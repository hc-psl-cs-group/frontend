<script setup lang="ts">
    import {
        type Ref,
        computed,
        ref
    } from 'vue';
    import {
        type StudySession,
        readStudySession,
        saveStudySession
    } from '@/ts/studySession';
    import MultipleChoiceQuestion from '@/components/questionnaire/MultipleChoiceQuestion.vue';
    import type {
        QuestionSet
    } from '@/ts/form';
    import QuestionnaireFollowUp from '@/views/QuestionnaireFollowUp.vue';
    import RadioQuestion from '@/components/questionnaire/RadioQuestion.vue';
    import logger from '@/ts/logger';
    import router from '@/router';
    import {
        storeAnswers
    } from '@/ts/saveQuestionnaire';

    const shuffle = <T>( items: T[] ): T[] => {
        const result = [ ...items ];

        for ( let i = result.length - 1; i > 0; i-- ) {
            const j = Math.floor( Math.random() * ( i + 1 ) );

            [
                result[i],
                result[j]
            ] = [
                result[j]!,
                result[i]!
            ];
        }

        return result;
    };

    const QUESTION_COUNT_PER_PAGE = 5;
    const questionIdxLow = ref( 0 );
    const questionIdxHigh = ref( QUESTION_COUNT_PER_PAGE );
    const highlightUnansweredQuestions = ref( false );
    const session = ref<StudySession | null>( null );
    const isLoading = ref( true );
    const isSubmitting = ref( false );
    const errorMessage = ref( '' );
    const showFollowUp = computed( () => session.value?.phase === 'feedback' );
    const setNumber = computed( () => ( session.value?.setIndex ?? 0 ) + 1 );
    const followUpQuestions = ref<QuestionSet | null>( null );
    const questionSet: Ref<QuestionSet> = ref( {
        'name': 'Question Set',
        'questions': [],
        'description': '',
        'followUpQuestions': []
    } );
    const answers: Ref<{
        [id: string]: string
    }> = ref( {} );
    const answeredCount = computed( () => Object.values( answers.value ).length );
    const progress = computed( () => {
        return questionSet.value.questions.length
            ? answeredCount.value / questionSet.value.questions.length
            : 0;
    } );

    const nextPage = () => {
        if ( questionIdxHigh.value >= questionSet.value.questions.length ) return;

        questionIdxLow.value = questionIdxHigh.value;
        questionIdxHigh.value += QUESTION_COUNT_PER_PAGE;
        logger.logPage( questionSet.value.name, Math.ceil( questionIdxLow.value / QUESTION_COUNT_PER_PAGE ) + 1 );
        window.scrollTo( {
            'behavior': 'smooth',
            'top': 0
        } );
    };

    const prevPage = () => {
        if ( questionIdxLow.value === 0 ) return;

        questionIdxHigh.value = questionIdxLow.value;
        questionIdxLow.value -= QUESTION_COUNT_PER_PAGE;
        logger.logPage( questionSet.value.name, Math.ceil( questionIdxLow.value / QUESTION_COUNT_PER_PAGE ) + 1 );
        window.scrollTo( {
            'behavior': 'smooth',
            'top': 0
        } );
    };

    const updateSession = ( changes: Partial<StudySession> ) => {
        if ( !session.value ) throw new Error( 'No study session' );

        const next = {
            ...session.value,
            ...changes
        };

        saveStudySession( next );
        session.value = next;
    };

    const loadFollowUp = async () => {
        const response = await fetch( '/surveys/study_feedback.json' );

        if ( !response.ok ) throw new Error( 'Could not load feedback questions' );

        followUpQuestions.value = await response.json() as QuestionSet;
    };

    const load = async () => {
        isLoading.value = true;
        errorMessage.value = '';

        try {
            session.value = readStudySession();

            if ( !session.value ) {
                await router.replace( '/app' );

                return;
            }

            // Condition names and source paths never appear in participant URLs.
            if ( location.search ) await router.replace( '/questions' );

            if ( session.value.phase === 'feedback' ) {
                await loadFollowUp();

                return;
            }

            if ( session.value.phase !== 'questions' ) return;

            const assigned = session.value.sets[session.value.setIndex];

            if ( !assigned ) throw new Error( 'No assigned question set' );

            const response = await fetch( assigned.url );

            if ( !response.ok ) throw new Error( 'Could not load questions' );

            questionSet.value = await response.json() as QuestionSet;
            logger.logStartQuestionnaire( questionSet.value.name, setNumber.value );
            // Randomize question order
            questionSet.value.questions = shuffle(
                questionSet.value.questions
            );

            // Randomize answer order but keep "Prefer not to answer" last
            questionSet.value.questions.forEach( question => {
                if ( !question.options ) return;

                const ordinaryOptions = question.options.filter(
                    option => option.trim().toLowerCase()
                        !== 'prefer not to answer'
                );
                const optOutOptions = question.options.filter(
                    option => option.trim().toLowerCase()
                        === 'prefer not to answer'
                );

                question.options = [
                    ...shuffle( ordinaryOptions ),
                    ...optOutOptions
                ];
            } );
        } catch {
            errorMessage.value = 'We could not load the questions. Please try again, or ask the researcher for help.';
        } finally {
            isLoading.value = false;
        }
    };

    const finishQuestionnaire = async () => {
        if ( isSubmitting.value || isLoading.value || session.value?.phase !== 'questions' ) return;

        if ( !questionSet.value.questions.length ) return;

        if ( questionSet.value.questions.some( question => !answers.value[question.id]?.trim() ) ) {
            alert( 'There are unanswered questions in this question set. Please answer all questions or select "Prefer not to answer" where it is offered.' );
            highlightUnansweredQuestions.value = true;

            return;
        }

        isSubmitting.value = true;
        errorMessage.value = '';

        try {
            await loadFollowUp();
            await storeAnswers( answers.value, questionSet.value.name );
            updateSession( {
                'phase': 'feedback'
            } );
            logger.logEndQuestionnaire( questionSet.value.name );
            window.scrollTo( {
                'behavior': 'smooth',
                'top': 0
            } );
        } catch {
            errorMessage.value = 'We could not save your answers or load the next step. Your answers are still here. Please try again.';
        } finally {
            isSubmitting.value = false;
        }
    };

    const finishFollowUp = async ( feedbackAnswers: Record<string, string> ) => {
        if ( isSubmitting.value || session.value?.phase !== 'feedback' ) return;

        isSubmitting.value = true;
        errorMessage.value = '';

        try {
            const assigned = session.value.sets[session.value.setIndex]!;

            // Keep ratings separate so an upsert cannot replace scenario answers.
            await storeAnswers( feedbackAnswers, assigned.name + ' - feedback' );
            updateSession( {
                'phase': session.value.setIndex === 0 ? 'between-sets' : 'complete'
            } );
            logger.logEndFollowUpQuestionnaire( assigned.name );
            window.scrollTo( {
                'behavior': 'smooth',
                'top': 0
            } );
        } catch {
            errorMessage.value = 'We could not save your feedback. Your answers are still here. Please try again.';
        } finally {
            isSubmitting.value = false;
        }
    };

    const startNextSet = async () => {
        if ( isLoading.value || session.value?.phase !== 'between-sets' ) return;

        try {
            updateSession( {
                'setIndex': 1,
                'phase': 'questions'
            } );
            answers.value = {};
            questionSet.value = {
                'name': 'Question Set',
                'questions': []
            };
            questionIdxLow.value = 0;
            questionIdxHigh.value = QUESTION_COUNT_PER_PAGE;
            highlightUnansweredQuestions.value = false;
            followUpQuestions.value = null;
            await load();
            window.scrollTo( {
                'behavior': 'smooth',
                'top': 0
            } );
        } catch {
            errorMessage.value = 'We could not continue to the next set. Please try again.';
        }
    };

    const logAnsweredQuestion = ( questionId: string ) => {
        logger.logAnswerQuestion( questionSet.value.name, questionId );
    };

    const questionList = computed( () => {
        return questionSet.value.questions.slice( questionIdxLow.value, questionIdxHigh.value );
    } );

    const logAnsweredQuestion = ( questionId: string ) => {
        logger.logAnswerQuestion( questionSet.value.name, questionId );
    };

    load();
</script>

<template>
    <div class="questionnaire-wrapper">
        <p v-if="errorMessage" role="alert">
            {{ errorMessage }}
        </p>
        <p v-if="isLoading" role="status">
            Loading your question set…
        </p>
        <div v-else-if="errorMessage && !questionSet.questions.length && !followUpQuestions">
            <button @click="load">
                Try again
            </button>
        </div>
        <div v-else-if="session?.phase === 'questions'">
            <RouterLink to="/app" class="back-link">
                <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back to study introduction
            </RouterLink>
            <header class="page-heading">
                <h1>Question set {{ setNumber }} of 2</h1>
                <p v-if="questionSet.description">
                    {{ questionSet.description }}
                </p>
            </header>

            <aside v-if="questionIdxLow === 0" class="survey-reminder">
                <strong>Please answer honestly.</strong>
                Choose what you would most likely do in each situation, using the same work role throughout both sets.
            </aside>
            <div class="progress panel">
                <div class="progress-heading">
                    <label for="questionnaire-progress">Questionnaire Progress</label>
                    <span class="progress-count" aria-live="polite">{{ answeredCount }} / {{ questionSet.questions.length }} answered</span>
                    <strong>{{ Math.round( progress * 100 ) }}%</strong>
                </div>
                <progress id="questionnaire-progress" :value="progress" max="1"></progress>
            </div>
            <nav class="page-navigation" aria-label="Questionnaire pages">
                <button class="secondary-button" :disabled="questionIdxLow === 0" @click="prevPage">
                    <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Previous page
                </button>
                <p>
                    Page {{ Math.ceil( questionIdxLow / QUESTION_COUNT_PER_PAGE ) + 1 }}
                    / {{ Math.max( 1, Math.ceil( questionSet.questions.length / QUESTION_COUNT_PER_PAGE ) ) }}
                </p>
                <button class="secondary-button" :disabled="questionIdxHigh >= questionSet.questions.length" @click="nextPage">
                    Next page <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </button>
            </nav>

            <section
                v-for="(question, index) in questionList"
                :key="index"
                class="question-card panel"
                :class="{ unanswered: highlightUnansweredQuestions && (answers[question.id]?.length ?? 0) === 0 }"
                :aria-labelledby="'question-' + question.id"
            >
                <div class="question-meta">
                    <span class="question-number">Question {{ questionIdxLow + index + 1 }}</span>
                    <span v-if="(answers[question.id]?.length ?? 0) > 0" class="answer-status">
                        Answered
                    </span>
                    <span v-else-if="highlightUnansweredQuestions" class="unanswered-status">Unanswered</span>
                </div>
                <h2 :id="'question-' + question.id">
                    {{ question.question }}
                </h2>
                <p v-if="question.explanation" class="question-explanation">
                    {{ question.explanation }}
                </p>

                <MultipleChoiceQuestion
                    v-if="question.type === 'multiple'"
                    v-model="answers[question.id]"
                    :question="question"
                    @change="logAnsweredQuestion( question.id )"
                />
                <RadioQuestion
                    v-if="question.type === 'radio'"
                    v-model="answers[question.id]"
                    :question="question"
                    @change="logAnsweredQuestion( question.id )"
                />
                <textarea
                    v-if="question.type === 'textarea'"
                    v-model="answers[question.id]"
                    :aria-labelledby="'question-' + question.id"
                    placeholder="Your response..."
                    rows="7"
                    @focusout="logAnsweredQuestion( question.id )"
                ></textarea>
                <input
                    v-if="question.type === 'short-text'"
                    v-model="answers[question.id]"
                    :aria-labelledby="'question-' + question.id"
                    placeholder="Your response..."
                    type="text"
                    @focusout="logAnsweredQuestion( question.id )"
                >
            </section>
            <nav class="page-navigation bottom-navigation" aria-label="Continue questionnaire">
                <button class="secondary-button" :disabled="questionIdxLow === 0" @click="prevPage">
                    <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Previous page
                </button>
                <p v-if="questionSet.questions.length" class="question-range">
                    {{ questionIdxLow + 1 }}–{{ Math.min( questionIdxHigh, questionSet.questions.length ) }}
                    of {{ questionSet.questions.length }}
                </p>
                <button
                    v-if="questionIdxHigh >= questionSet.questions.length"
                    :disabled="isSubmitting"
                    :aria-busy="isSubmitting"
                    @click="finishQuestionnaire"
                >
                    Submit <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </button>
                <button v-else @click="nextPage">
                    Next page <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </button>
            </nav>
        </div>
        <QuestionnaireFollowUp
            v-else-if="showFollowUp && followUpQuestions"
            :questions="followUpQuestions.questions"
            :set-number="setNumber"
            :is-submitting="isSubmitting"
            @finish="finishFollowUp"
        />
        <section v-else-if="session?.phase === 'between-sets'" class="page-heading">
            <h1>One set completed</h1>
            <p>Thank you. You'll now answer the second question set and give feedback on it.</p>
            <p>Use the same work role as before. Continue when you're ready.</p>
            <button @click="startNextSet">
                Start question set 2
            </button>
        </section>
        <section v-else-if="session?.phase === 'complete'" class="page-heading">
            <h1>Both question sets completed</h1>
            <p>Thank you for taking part in the SPARQ study.</p>
            <p>Please let the researcher know that you've finished this part of the study.</p>
        </section>
    </div>
</template>

<style lang="scss">
    @use '@/scss/pages/questionnaire.scss';
</style>
