<script setup lang="ts">
    import {
        type PropType, ref
    } from 'vue';
    import type {
        Question
    } from '@/ts/form';
    import RadioQuestion from '@/components/questionnaire/RadioQuestion.vue';

    const props = defineProps( {
        'setNumber': {
            'type': Number,
            'default': 1
        },
        'isSubmitting': {
            'type': Boolean,
            'default': false
        },
        'questions': {
            'type': Array as PropType<Question[]>,
            'required': true
        }
    } );
    const emit = defineEmits<{
        'finish': [answers: Record<string, string>]
    }>();
    const answers = ref<Record<string, string>>( {} );

    const submit = () => {
        if ( props.isSubmitting ) return;

        emit( 'finish', {
            ...answers.value
        } );
    };
</script>

<template>
    <div class="questionnaire-wrapper follow-up">
        <header class="page-heading">
            <h1>Your experience of question set {{ setNumber }}</h1>
            <p>
                Thank you. The next questions ask about your experience of the set you've just answered.
                Please answer based on that set only.
            </p>
        </header>
        <section
            v-for="(question, index) in props.questions"
            :key="question.id"
            class="question-card panel"
            :aria-labelledby="'feedback-' + question.id"
        >
            <div class="question-meta">
                <span class="question-number">Question {{ index + 1 }}</span>
                <span v-if="(answers[question.id]?.length ?? 0) > 0" class="answer-status">
                    Answered
                </span>
            </div>
            <h2 :id="'feedback-' + question.id">
                {{ question.question }}
            </h2>
            <RadioQuestion
                v-if="question.type === 'radio'"
                v-model="answers[question.id]"
                :question="question"
            />
            <textarea
                v-else-if="question.type === 'textarea'"
                v-model="answers[question.id]"
                :aria-labelledby="'feedback-' + question.id"
                rows="5"
                placeholder="Your answer..."
            ></textarea>
            <input
                v-else-if="question.type === 'short-text'"
                v-model="answers[question.id]"
                :aria-labelledby="'feedback-' + question.id"
                type="text"
                placeholder="Your answer..."
            >
        </section>
        <div class="follow-up-actions bottom-navigation">
            <button
                type="button"
                :disabled="isSubmitting"
                :aria-busy="isSubmitting"
                @click="submit"
            >
                {{ setNumber === 1 ? 'Submit feedback and continue' : 'Submit feedback and finish' }}
                <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
            </button>
        </div>
    </div>
</template>

<style lang="scss">
    @use '@/scss/pages/questionnaire.scss';
</style>

