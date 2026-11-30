<script setup lang="ts">
    import {
        type Ref,
        computed,
        ref
    } from 'vue';
    import MultipleChoiceQuestion from '@/components/questionnaire/MultipleChoiceQuestion.vue';
    import type {
        QuestionSet
    } from '@/ts/form';
    import QuestionnaireFollowUp from '@/views/QuestionnaireFollowUp.vue';
    import RadioQuestion from '@/components/questionnaire/RadioQuestion.vue';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';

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

    const nextPage = () => {
        questionIdxLow.value = questionIdxHigh.value;
        questionIdxHigh.value += QUESTION_COUNT_PER_PAGE;
        window.scrollTo( {
            'behavior': 'smooth',
            'top': 0
        } );
    };

    const prevPage = () => {
        questionIdxHigh.value = questionIdxLow.value;
        questionIdxLow.value -= QUESTION_COUNT_PER_PAGE;
        window.scrollTo( {
            'behavior': 'smooth',
            'top': 0
        } );
    };

    const load = async () => {
        const file = location.search.substring(
            location.search.indexOf( 'q=' ) + 2
        );

        try {
            const endIdx = file.indexOf( '&' );

            questionSet.value = await (
                await fetch(
                    file.slice(
                        0,
                        endIdx >= 0 ? endIdx : undefined
                    )
                )
            ).json() as QuestionSet;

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

    const questionSet: Ref<QuestionSet> = ref( {
        'name': 'Question Set',
        'questions': [],
        'description': '',
        'followUpQuestions': []
    } );
    const answers: Ref<{
        [id: string]: string
    }> = ref( {} );

    const storeAnswers = () => {
        request.put( '/responses/record', JSON.stringify(
            {
                'answers': answers.value,
                'questionSetId': questionSet.value.name
            }
        ) );
    };


    const showFollowUp = ref( false );
    const followUpQuestions = ref<QuestionSet | null>( null );

    const finishQuestionnaire = async () => {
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
            <progress :value="questionIdxLow / questionSet.questions.length" min="0" max="1"></progress>
            {{ Math.round( questionIdxLow / questionSet.questions.length * 100 ) }}%
        </div>
        <span>
            <button v-if="questionIdxLow > 0" @click="prevPage">
                Previous page
            </button>
            <button v-if="questionIdxHigh < questionSet.questions.length" @click="nextPage">
                Next page
            </button>
        </span>

        <div
            v-for="(question, index) in questionList"
            :key="index"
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
