<script setup lang="ts">
    import {
        watch
    } from 'vue';

    const props = defineProps<{
        'text': string,
        'labelLast'?: boolean
    }>();
    const state = defineModel<boolean>();
    const emit = defineEmits<{
        ( e: 'change', newState: boolean ): void
    }>();

    watch( state, newState => {
        emit( 'change', newState! );
    } );
</script>

<template>
    <label class="switch-option" :class="{ 'label-last': props.labelLast }">
        <span v-if="!props.labelLast" class="switch-text">{{ props.text }}</span>
        <span class="switch">
            <input v-model="state" type="checkbox">
            <span class="slider round" aria-hidden="true"></span>
        </span>
        <span v-if="props.labelLast" class="switch-text">{{ props.text }}</span>
    </label>
</template>

<style scoped lang="scss">
    @use '@/scss/components/toggles.scss';
</style>
