const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const {parse, compileScript} = require('@vue/compiler-sfc');
const ts = require('typescript');
const {createSSRApp, h} = require('vue');
const {renderToString} = require('@vue/server-renderer');

const root = path.resolve(__dirname, '..');
const readJSON = name => JSON.parse(fs.readFileSync(path.join(root, 'public', name), 'utf8'));
const settle = () => new Promise(resolve => setImmediate(resolve));

// Compile the actual components/helpers. Backend requests and telemetry stay in memory.
function environment({group = '', inline = false, random = 0.1, storage = new Map()} = {}) {
    const calls = {puts: [], posts: [], gets: [], routes: [], replacements: [], alerts: [], confirmations: [], logs: [], fetches: []};
    const controls = {failPut: false, failGroup: false, failedAsset: '', pendingSave: null};
    const cache = new Map();
    const math = Object.create(Math);
    math.random = () => random;
    const sdk = {request: {
        get: async url => {
            calls.gets.push(url);
            if (controls.failGroup) throw new Error('Unavailable');
            return {ok: true, json: async () => ({groupId: group})};
        },
        post: async (url, body) => {
            calls.posts.push({url, body: JSON.parse(body)});
            if (controls.failGroup) throw new Error('Unavailable');
            return {ok: true};
        },
        put: async (url, body) => {
            calls.puts.push({url, body: JSON.parse(body)});
            if (controls.pendingSave) await controls.pendingSave;
            if (controls.failPut) throw new Error('Unavailable');
            return {ok: true};
        }
    }, auth: {logout() {}, check: async () => true}};
    const sandbox = {
        console, Response, Math: math,
        sessionStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key)
        },
        location: {search: '', assign() {}},
        window: {scrollTo() {}},
        alert: message => calls.alerts.push(message),
        confirm: message => {calls.confirmations.push(message); return true;},
        fetch: async url => {
            calls.fetches.push(url);
            return {ok: url !== controls.failedAsset, json: async () => readJSON(url.replace(/^\//, ''))};
        }
    };
    function loadModule(filename) {
        const absolute = path.resolve(root, filename);
        if (cache.has(absolute)) return cache.get(absolute);
        let source = fs.readFileSync(absolute, 'utf8');
        if (absolute.endsWith('.vue')) {
            const descriptor = parse(source, {filename: absolute}).descriptor;
            source = compileScript(descriptor, {id: absolute, inlineTemplate: inline}).content;
        }
        const js = ts.transpileModule(source, {compilerOptions: {
            module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022
        }}).outputText;
        const module = {exports: {}};
        const localRequire = name => {
            if (name === '@janishutz/oidc-login-sdk-browser') return sdk;
            if (name === '@flaglogr/js') return {log: (...args) => calls.logs.push(args)};
            if (name === '@/router') return {
                push: async url => calls.routes.push(url),
                replace: async url => calls.replacements.push(url)
            };
            if (name === '@/stores/authstore') return {useAuthStore: () => ({isAuth: true})};
            if (name.startsWith('@/') || name.startsWith('.')) {
                let target = name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : path.resolve(path.dirname(absolute), name);
                if (!path.extname(target)) target += '.ts';
                return loadModule(target);
            }
            return require(name);
        };
        vm.runInNewContext(js, {...sandbox, require: localRequire, module, exports: module.exports}, {filename: absolute});
        cache.set(absolute, module.exports);
        return module.exports;
    }
    const load = filename => loadModule(filename).default;
    const sessions = () => loadModule('src/ts/studySession.ts');
    const prepare = (role = group || 'salesperson', phase = 'questions', setIndex = 0) => {
        const session = sessions().prepareStudySession(readJSON('manifest.json'), role);
        session.phase = phase;
        session.setIndex = setIndex;
        sessions().saveStudySession(session);
        return session;
    };
    return {load, loadModule, sessions, prepare, calls, controls, storage};
}

async function questionnaire(settings = {}) {
    const env = environment(settings);
    env.prepare(settings.group || 'salesperson', settings.phase, settings.setIndex);
    const state = env.load('src/views/QuestionnaireView.vue').setup({}, {expose() {}});
    await settle();
    return {...env, state};
}

async function render(filename, props = {}, settings = {}) {
    const env = environment({...settings, inline: true});
    if (filename.endsWith('QuestionnaireView.vue')) env.prepare(settings.group || 'salesperson', settings.phase, settings.setIndex);
    const component = env.load(filename);
    const setup = component.setup;
    const app = createSSRApp({...component, async setup(props, context) {
        const result = setup(props, context);
        await settle();
        return result;
    }}, props);
    app.component('RouterLink', {props: ['to'], setup: (props, {slots}) => () => h('a', {href: props.to}, slots.default?.())});
    return renderToString(app);
}

function answerAll(state) {
    for (const question of state.questionSet.value.questions) state.answers.value[question.id] = question.options.at(-1);
}

test('both possible orders contain the correct pair and survive refresh without reassigning', () => {
    for (const group of ['salesperson', 'ml-engineer']) {
        const first = environment({group, random: 0.1});
        const second = environment({group, random: 0.9});
        const a = first.prepare();
        const b = second.prepare();
        assert.deepEqual(Array.from(a.sets, s => s.url), Array.from(b.sets, s => s.url).reverse());
        const reload = environment({group, random: 0.9, storage: first.storage});
        assert.deepEqual(JSON.parse(JSON.stringify(reload.prepare())), JSON.parse(JSON.stringify(a)));
        assert.equal(a.sets.length, 2);
        assert.notEqual(a.sets[0].url, a.sets[1].url);
    }
});

test('all three original instruments retain every question, option and opt-out after shuffling', async () => {
    for (const settings of [{group: 'salesperson', random: 0.1}, {group: 'salesperson', random: 0.9}, {group: 'ml-engineer', random: 0.9}]) {
        const {state} = await questionnaire(settings);
        const original = readJSON(state.session.value.sets[0].url.slice(1));
        assert.equal(state.questionSet.value.questions.length, original.questions.length);
        for (const expected of original.questions) {
            const actual = state.questionSet.value.questions.find(q => q.id === expected.id);
            assert.equal(actual.question, expected.question);
            assert.equal(actual.explanation, expected.explanation);
            assert.deepEqual([...actual.options].sort(), [...expected.options].sort());
            if (expected.options.includes('Prefer not to answer')) assert.equal(actual.options.at(-1), 'Prefer not to answer');
        }
    }
});

test('page navigation keeps answers by ID and respects both boundaries', async () => {
    const {state} = await questionnaire();
    const first = state.questionList.value[0];
    state.answers.value[first.id] = first.options[0];
    state.prevPage();
    assert.equal(state.questionIdxLow.value, 0);
    state.nextPage();
    assert.equal(state.questionIdxLow.value, 5);
    state.prevPage();
    assert.equal(state.answers.value[first.id], first.options[0]);
    assert.equal(state.answeredCount.value, 1);
    assert.equal(state.progress.value, 1 / state.questionSet.value.questions.length);
    while (state.questionIdxHigh.value < state.questionSet.value.questions.length) state.nextPage();
    const last = state.questionIdxLow.value;
    state.nextPage();
    assert.equal(state.questionIdxLow.value, last);
});

test('complete flow saves both sets and their separate feedback before finishing', async () => {
    const {state, calls} = await questionnaire();
    await state.finishQuestionnaire();
    assert.equal(state.highlightUnansweredQuestions.value, true);
    assert.equal(calls.puts.length, 0);
    for (let index = 0; index < 2; index++) {
        const name = state.questionSet.value.name;
        answerAll(state);
        await state.finishQuestionnaire();
        assert.equal(state.showFollowUp.value, true);
        assert.deepEqual(calls.puts.at(-1), {url: '/responses/record', body: {answers: {...state.answers.value}, questionSetId: name}});
        await state.finishFollowUp({REL1: '4 - Neither agree nor disagree', LEN3: '12'});
        assert.equal(calls.puts.at(-1).body.questionSetId, name + ' - feedback');
        assert.equal(calls.puts.at(-1).body.answers.LEN3, '12');
        if (index === 0) {
            assert.equal(state.session.value.phase, 'between-sets');
            await state.startNextSet();
            assert.equal(state.setNumber.value, 2);
            assert.equal(state.questionIdxLow.value, 0);
            assert.equal(state.answeredCount.value, 0);
            assert.notEqual(state.questionSet.value.name, name);
        }
    }
    assert.equal(state.session.value.phase, 'complete');
    assert.equal(calls.puts.length, 4);
    assert.deepEqual(calls.logs.filter(([event]) => event === 'start-questionnaire').map(([, data]) => data.setNumber), [1, 2]);
});

test('failed scenario or feedback saves retain the current step for retry', async () => {
    const {state, controls} = await questionnaire();
    answerAll(state);
    controls.failPut = true;
    await state.finishQuestionnaire();
    assert.equal(state.session.value.phase, 'questions');
    assert.equal(state.answeredCount.value, 31);
    assert.match(state.errorMessage.value, /could not save/);
    controls.failPut = false;
    await state.finishQuestionnaire();
    controls.failPut = true;
    await state.finishFollowUp({REL1: '4 - Neither agree nor disagree'});
    assert.equal(state.session.value.phase, 'feedback');
    assert.match(state.errorMessage.value, /could not save your feedback/);
});

test('double submission cannot issue a second request while saving', async () => {
    const {state, controls, calls} = await questionnaire();
    let release;
    controls.pendingSave = new Promise(resolve => {release = resolve;});
    answerAll(state);
    const first = state.finishQuestionnaire();
    await settle();
    await state.finishQuestionnaire();
    assert.equal(calls.puts.length, 1);
    release();
    await first;
    assert.equal(state.session.value.phase, 'feedback');
});

test('failure to load set two never leaves set one available for resubmission', async () => {
    const {state, controls, calls} = await questionnaire();
    answerAll(state);
    await state.finishQuestionnaire();
    await state.finishFollowUp({REL1: '4 - Neither agree nor disagree'});
    controls.failedAsset = state.session.value.sets[1].url;
    await state.startNextSet();
    assert.equal(state.questionSet.value.questions.length, 0);
    const saves = calls.puts.length;
    await state.finishQuestionnaire();
    assert.equal(calls.puts.length, saves);
    controls.failedAsset = '';
    await state.load();
    assert.equal(state.questionSet.value.questions.length, 31);
});

test('role selection goes through background questions, then one neutral start action', async () => {
    const env = environment();
    const state = env.load('src/views/QuestionnaireSelectPage.vue').setup({}, {expose() {}});
    await settle();
    state.selectGroup('salesperson');
    assert.equal(state.showInitialQuestionnaire.value, true);
    assert.equal(env.calls.posts.length, 0);
    await state.startStudy();
    assert.equal(env.calls.routes.length, 0);
    await state.completeGroupSelection();
    assert.deepEqual(env.calls.posts, [{url: '/user/group', body: {groupId: 'salesperson'}}]);
    await state.startStudy();
    assert.deepEqual(env.calls.routes, ['/questions']);
    assert.equal(env.sessions().readStudySession().groupId, 'salesperson');
});

test('failed role lookup keeps the study unavailable instead of offering an incorrect role choice', async () => {
    const env = environment();
    env.controls.failGroup = true;
    const state = env.load('src/views/QuestionnaireSelectPage.vue').setup({}, {expose() {}});
    await settle();
    assert.equal(state.studyLoaded.value, false);
    await state.startStudy();
    assert.equal(env.calls.routes.length, 0);
});

test('returning to the study restores the current phase and set number', async () => {
    const first = await questionnaire();
    answerAll(first.state);
    await first.state.finishQuestionnaire();
    const reload = environment({storage: first.storage});
    const state = reload.load('src/views/QuestionnaireView.vue').setup({}, {expose() {}});
    await settle();
    assert.equal(state.showFollowUp.value, true);
    assert.equal(state.setNumber.value, 1);
    await state.finishFollowUp({REL1: '4 - Neither agree nor disagree'});
    await state.startNextSet();
    const again = environment({storage: first.storage});
    assert.equal(again.sessions().readStudySession().setIndex, 1);
});

test('a bare questions URL requires an assigned session', async () => {
    const env = environment();
    env.load('src/views/QuestionnaireView.vue').setup({}, {expose() {}});
    await settle();
    assert.deepEqual(env.calls.replacements, ['/app']);
    assert.equal(env.calls.fetches.length, 0);
});

test('participant screens hide condition names across roles, orders and every study phase', async () => {
    for (const group of ['salesperson', 'ml-engineer']) {
        const selection = await render('src/views/QuestionnaireSelectPage.vue', {}, {group});
        assert.match(selection, /the SPARQ study/);
        assert.match(selection, /order is assigned automatically/);
        assert.doesNotMatch(selection, /Start this set|Choose a question set|Pick one question set|\/surveys\//);
        for (const random of [0.1, 0.9]) {
            for (const [phase, setIndex] of [['questions', 0], ['feedback', 0], ['between-sets', 0], ['questions', 1], ['feedback', 1], ['complete', 1]]) {
                const html = await render('src/views/QuestionnaireView.vue', {}, {group, random, phase, setIndex});
                assert.doesNotMatch(html, /generic|role-tailored|ML engineer situations|Salesperson situations|\/surveys\//i);
                if (phase === 'questions') {
                    assert.match(html, new RegExp('Question set ' + (setIndex + 1) + ' of 2'));
                    assert.equal((html.match(/class="question-card panel"/g) || []).length, 5);
                }
            }
        }
    }
});

test('follow-up retains all original questions and free-text controls', async () => {
    const questions = readJSON('surveys/study_feedback.json').questions;
    const html = await render('src/views/QuestionnaireFollowUp.vue', {questions, setNumber: 2});
    assert.equal((html.match(/class="question-card panel"/g) || []).length, questions.length);
    for (const question of questions) assert.ok(html.includes(question.question), question.id);
    assert.match(html, /aria-labelledby="feedback-LEN3"/);
    assert.match(html, /Submit feedback and finish/);
});

test('single-choice controls preserve stored values, group names and selected state', async () => {
    const question = {id: 'Q1', question: 'A scenario', type: 'radio', options: ['Option A', 'Prefer not to answer']};
    const html = await render('src/components/questionnaire/RadioQuestion.vue', {question, modelValue: 'Option A'});
    assert.match(html, /name="Q1"/);
    assert.match(html, /value="Option A" checked/);
    assert.match(html, /for="Q1-option-0"/);
});


test('background questions keep PR #20 values and save only relevant experience before continuing', async () => {
    const env = environment();
    const events = [];
    const state = env.load('src/components/elements/InitialQuestionnaire.vue').setup({}, {expose() {}, emit: event => events.push(event)});
    state.answers.value['start-role'] = 'Yes, currently';
    state.answers.value['start-cs-knowledge'] = 'Average';
    await state.saveAnswers();
    assert.equal(env.calls.puts.length, 0);
    state.answers.value['start-role-experience'] = 'One to four years';
    env.controls.failPut = true;
    await state.saveAnswers();
    assert.equal(events.length, 0);
    assert.match(state.errorMessage.value, /could not save/);
    env.controls.failPut = false;
    state.answers.value['start-role'] = 'No';
    await state.saveAnswers();
    assert.deepEqual(env.calls.puts.at(-1), {url: '/responses/record', body: {
        questionSetId: 'start-questions',
        answers: {'start-role': 'No', 'start-cs-knowledge': 'Average'}
    }});
    assert.deepEqual(events, ['complete']);
});
