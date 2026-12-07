<script setup lang="ts">
    import {
        type Ref,
        ref
    } from 'vue';
    import PopupElement from './PopupElement.vue';
    import type {
        Question
    } from '@/ts/form';
    import RadioQuestion from '../questionnaire/RadioQuestion.vue';
    import {
        storeAnswers
    } from '@/ts/saveQuestionnaire';

    const showPopup = defineModel<boolean>( {
        'required': true
    } );
    const emit = defineEmits<{
        ( e: 'complete' ): void
        ( e: 'cancel' ): void
    }>();
    const questions: Question[] = [
        {
            'question': '',
            'id': 'start-role',
            'type': 'radio',
            'options': [
                'Yes, currently',
                'Yes, in the past',
                'No'
            ]
        },
        {
            'question': '',
            'id': 'start-role-experience',
            'type': 'radio',
            'options': [
                'Less than 1 year',
                'One to four years',
                'Four to ten years',
                'Ten years or more'
            ]
        },
        {
            'question': '',
            'id': 'start-cs-knowledge',
            'type': 'radio',
            'options': [
                'Very low',
                'Low',
                'Below Average',
                'Average',
                'Above average',
                'High',
                'Very high'
            ]
        }
    ];
    const answers: Ref<Record<string, string>> = ref( {} );

    const saveAnswers = async () => {
        if ( Object.keys( answers.value ).length < 2 ) {
            return alert( 'Some questions are not filled out' );
        } else if ( ( answers.value['start-role'] === 'Yes, currently' || answers.value['start-role'] === 'Yes, in the past' )
            && !answers.value['start-role-experience'] ) {
            return alert( 'Please also tell us about your work experience' );
        } else if ( !answers.value['start-role'] || !answers.value['start-cs-knowledge'] ) {
            return alert( 'Please answer all questions' );
        }

        await storeAnswers( answers.value, 'start-questions' );
        emit( 'complete' );
    };

    const cancel = () => {
        emit( 'cancel' );
        showPopup.value = false;
    };
</script>

<template>
    <div>
        <PopupElement v-model="showPopup">
            <h1>Questions about you</h1>
            <div class="questionnaire-wrapper">
                <div>
                    <h3>Do you currently work, or have you worked in the past, in your selected role?</h3>
                    <RadioQuestion v-model="answers['start-role']" :question="questions[0]!" />
                </div>
                <div v-if="answers['start-role'] === 'Yes, currently' || answers['start-role'] === 'Yes, in the past'">
                    <h3>How long in total have you worked in this role?</h3>
                    <RadioQuestion v-model="answers['start-role-experience']" :question="questions[1]!" />
                </div>
                <div>
                    <h3>How would you rate your own knowledge of IT / Cyber Security?</h3>
                    <RadioQuestion v-model="answers['start-cs-knowledge']" :question="questions[2]!" />
                </div>
            </div>
            <button @click="cancel">
                Cancel
            </button>
            <button @click="saveAnswers">
                Submit and start survey
            </button>
        </PopupElement>
    </div>
</template>

<style lang="scss">
    @use '@/scss/pages/questionnaire.scss';

.questionnaire-wrapper {
    height: 50vh;
    width: 50vw;
    overflow-x: scroll;

    >div {
        padding: 5px;
        width: 90%;

        >h3 {
            width: 100%;
            text-align: left;
            margin: 5px;
        }
    }
}
</style>
