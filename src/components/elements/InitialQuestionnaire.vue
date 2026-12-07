<script setup lang="ts">
    import {
        type Ref,
        ref
    } from 'vue';
    import type {
        Question
    } from '@/ts/form';
    import RadioQuestion from '../questionnaire/RadioQuestion.vue';
    import {
        storeAnswers
    } from '@/ts/saveQuestionnaire';

    const emit = defineEmits<{
        'complete': []
        'cancel': []
    }>();
    const questions: Question[] = [
        {
            'question': 'Do you currently work, or have you worked in the past, in your selected role?',
            'id': 'start-role',
            'type': 'radio',
            'options': [
                'Yes, currently',
                'Yes, in the past',
                'No'
            ]
        },
        {
            'question': 'How long in total have you worked in this role?',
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
            'question': 'How would you rate your own knowledge of IT / Cyber Security?',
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
    const isSubmitting = ref( false );
    const errorMessage = ref( '' );

    const saveAnswers = async () => {
        if ( isSubmitting.value ) return;

        if ( Object.keys( answers.value ).length < 2 ) {
            return alert( 'Some questions are not filled out' );
        } else if ( ( answers.value['start-role'] === 'Yes, currently' || answers.value['start-role'] === 'Yes, in the past' )
            && !answers.value['start-role-experience'] ) {
            return alert( 'Please also tell us about your work experience' );
        } else if ( !answers.value['start-role'] || !answers.value['start-cs-knowledge'] ) {
            return alert( 'Please answer all questions' );
        }

        isSubmitting.value = true;
        errorMessage.value = '';

        try {
            const payload = {
                ...answers.value
            };

            if ( payload['start-role'] === 'No' ) delete payload['start-role-experience'];

            await storeAnswers( payload, 'start-questions' );
            emit( 'complete' );
        } catch {
            errorMessage.value = 'We could not save your answers. Please try again.';
        } finally {
            isSubmitting.value = false;
        }
    };

    const cancel = () => {
        if ( isSubmitting.value ) return;

        emit( 'cancel' );
    };
</script>

<template>
    <section class="background-questions" aria-labelledby="background-title">
        <h2 id="background-title">
            A few questions before you begin
        </h2>
        <p>These questions ask about your experience in the role you've selected.</p>
        <section v-for="(question, index) in questions" :key="question.id">
            <template v-if="index !== 1 || answers['start-role'] === 'Yes, currently' || answers['start-role'] === 'Yes, in the past'">
                <h3>{{ question.question }}</h3>
                <RadioQuestion v-model="answers[question.id]" :question="question" />
            </template>
        </section>
        <p v-if="errorMessage" role="alert">
            {{ errorMessage }}
        </p>
        <div class="background-actions">
            <button class="secondary-button" :disabled="isSubmitting" @click="cancel">
                Back to roles
            </button>
            <button :disabled="isSubmitting" :aria-busy="isSubmitting" @click="saveAnswers">
                Save and continue
            </button>
        </div>
    </section>
</template>

<style scoped lang="scss">
.background-questions {
    padding-block: 28px;
    >h2 { margin-top: 0; font-size: 1.15rem; }
    >p { color: var(--text-muted); }
    h3 { margin: 28px 0 16px; font-size: 1rem; line-height: 1.6; }
}
.background-actions { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 28px; }
</style>
