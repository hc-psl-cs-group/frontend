<script setup lang="ts">
    import type {
        Question
    } from '@/ts/form';

    const props = defineProps<{
        'question': Question
    }>();
    const answer = defineModel<string>();
</script>

<template>
    <div class="answer-options" role="radiogroup" :aria-label="question.question">
        <label
            v-for="(option, index) in props.question.options!"
            :key="index"
            class="answer-option"
            :for="question.id + '-option-' + index"
        >
            <input
                :id="question.id + '-option-' + index"
                v-model="answer"
                type="radio"
                :name="question.id"
                :value="option"
            >
            <span>{{ option }}</span>
        </label>
    </div>
</template>
