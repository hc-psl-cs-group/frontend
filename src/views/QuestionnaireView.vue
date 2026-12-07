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
        } catch ( error ) {
            console.error( error );
            alert( 'Failed to load questions' );
        }
    };

    const storeAnswers = () => {
        request.put( '/responses/record', JSON.stringify(
            {
                'answers': answers.value,
                'questionSetId': questionSet.value.name
            }
        ) );
    };

    const finishQuestionnaire = async () => {
        if ( questionSet.value.questions.length > Object.values( answers.value ).length ) {
            alert( 'There are unanswered questions in this question set. Please answer all questions or select "Prefer not to answer"' );
            highlightUnansweredQuestions.value = true;

            return;
        }

        window.scrollTo( {
            'behavior': 'smooth',
            'top': 0
        } );

        try {
            const response = await fetch( '/surveys/study_feedback.json' );

            if ( !response.ok ) {
                throw new Error( 'Could not load follow-up questions' );
            }

            followUpQuestions.value = await response.json() as QuestionSet;
            storeAnswers();
            showFollowUp.value = true;
        } catch ( error ) {
            console.error( error );
            alert( 'Failed to load follow-up questionnaire' );
        }
    };

    const finishFollowUp = ( feedbackAnswers: Record<string, string> ) => {
        console.log( 'Main questionnaire answers:', answers.value );
        console.log( 'Follow-up answers:', feedbackAnswers );
        alert( 'Questionnaire completed!' );
    };

    const questionList = computed( () => {
        return questionSet.value.questions.slice( questionIdxLow.value, questionIdxHigh.value );
    } );

    load();
</script>

<template>
    <div v-if="!showFollowUp" class="questionnaire-wrapper">
        <h1>{{ questionSet.name }}</h1>

        <RouterLink to="/app">
            Back to selector
        </RouterLink>

        <p v-if="questionSet.description">
            {{ questionSet.description }}
        </p>

        <div class="progress">
            <p>
                Questionnaire Progress
            </p>
            <progress :value="Object.values( answers ).length / questionSet.questions.length" min="0" max="1"></progress>
            <p>
                {{ Math.round( Object.values( answers ).length / questionSet.questions.length * 100 ) }}%
            </p>
        </div>
        <span>
            <button :class="[questionIdxLow > 0 ? undefined : 'inactive']" @click="prevPage">
                Previous page
            </button>
            <p>
                Page {{ Math.ceil( questionIdxLow / QUESTION_COUNT_PER_PAGE ) + 1 }}
                / {{ Math.ceil( questionSet.questions.length / QUESTION_COUNT_PER_PAGE ) }}
            </p>
            <button :class="[questionIdxHigh < questionSet.questions.length ? undefined : 'inactive']" @click="nextPage">
                Next page
            </button>
        </span>

        <div
            v-for="(question, index) in questionList"
            :key="index"
            :class="[highlightUnansweredQuestions && (answers[question.id]?.length ?? 0) === 0 ? 'unanswered' : undefined]"
        >
            <h2>{{ question.question }}</h2>

            <p v-if="question.explanation">
                {{ question.explanation }}
            </p>

            <MultipleChoiceQuestion
                v-if="question.type === 'multiple'"
                v-model="answers[question.id]"
                :question="question"
            />

            <RadioQuestion
                v-if="question.type === 'radio'"
                v-model="answers[question.id]"
                :question="question"
            />

            <textarea
                v-if="question.type === 'textarea'"
                v-model="answers[question.id]"
                placeholder="Your response..."
                rows="7"
            ></textarea>

            <input
                v-if="question.type === 'short-text'"
                v-model="answers[question.id]"
                placeholder="Your response..."
                type="text"
            >
        </div>
        <button v-if="questionIdxHigh >= questionSet.questions.length" @click="finishQuestionnaire">
            Submit
        </button>
        <span v-else>
            <button v-if="questionIdxLow > 0" @click="prevPage">
                Previous page
            </button>
            <button @click="nextPage">
                Next page
            </button>
        </span>
    </div>

    <QuestionnaireFollowUp
        v-else-if="followUpQuestions"
        :questions="followUpQuestions.questions"
        @finish="finishFollowUp"
    />
</template>

<style lang="scss">
    @use '@/scss/pages/questionnaire.scss';
</style>
