<script setup lang="ts">
    import {
        type ComputedRef,
        type Ref,
        computed,
        ref
    } from 'vue';
    import InitialQuestionnaire from '@/components/elements/InitialQuestionnaire.vue';
    import type {
        Manifest
    } from '@/ts/form';
    import {
        prepareStudySession
    } from '@/ts/studySession';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';
    import router from '@/router';

    const manifest: Ref<Manifest> = ref( {
        'name': 'the SPARQ study',
        'questionSets': [],
        'groups': []
    } );

    const selectedGroupId = ref( '' );
    const pendingGroupId = ref( '' );
    const showInitialQuestionnaire = ref( false );
    const backgroundComplete = ref( false );
    const isLoading = ref( true );
    const studyLoaded = ref( false );
    const isStarting = ref( false );
    const errorMessage = ref( '' );

    const startStudy = async () => {
        if ( isStarting.value || !selectedGroupId.value || showInitialQuestionnaire.value ) return;

        isStarting.value = true;
        errorMessage.value = '';

        try {
            prepareStudySession( manifest.value, selectedGroupId.value );
            await router.push( '/questions' );
        } catch {
            errorMessage.value = 'We could not start the study. Please try again, or ask the researcher for help.';
        } finally {
            isStarting.value = false;
        }
    };

    const selectGroup = ( id: string ) => {
        if ( isLoading.value || !confirm( 'Use this role for both question sets? You cannot change it later.' ) ) return;

        pendingGroupId.value = id;
        backgroundComplete.value = false;
        showInitialQuestionnaire.value = true;
    };

    const completeGroupSelection = async () => {
        if ( isLoading.value ) return;

        backgroundComplete.value = true;
        isLoading.value = true;
        errorMessage.value = '';

        try {
            const response = await request.post( '/user/group', JSON.stringify( {
                'groupId': pendingGroupId.value
            } ) );

            if ( !response.ok ) throw new Error( 'Could not save role' );

            selectedGroupId.value = pendingGroupId.value;
            showInitialQuestionnaire.value = false;
        } catch {
            errorMessage.value = 'Your background answers were saved, but we could not save your role. Please try again.';
        } finally {
            isLoading.value = false;
        }
    };

    const cancelGroupSelection = () => {
        pendingGroupId.value = '';
        showInitialQuestionnaire.value = false;
    };

    const load = async () => {
        isLoading.value = true;
        studyLoaded.value = false;
        errorMessage.value = '';

        try {
            const response = await fetch( '/manifest.json' );

            if ( !response.ok ) throw new Error( 'Could not load study' );

            manifest.value = await response.json() as Manifest;
            selectedGroupId.value = ( await ( await request.get( '/user/group' ) ).json() ).groupId;
            studyLoaded.value = true;
        } catch {
            errorMessage.value = 'We could not load the study. Please try again.';
        } finally {
            isLoading.value = false;
        }
    };

    load();
</script>

<template>
    <div class="selection-page">
        <header class="page-heading">
            <h1>{{ manifest.name }}</h1>
        </header>
        <section class="survey-introduction" aria-labelledby="intro-title">
            <h2 id="intro-title">
                Before you begin
            </h2>
            <p>
                This part of the study examines how people experience and answer questions about cybersecurity at work.
                You'll complete two question sets and give feedback after each.
            </p>
            <p>
                Read each situation carefully and answer honestly, based on what you would most likely do
                in the role you're using for this study. Use the same role for both sets.
            </p>
            <p>
                You can revisit earlier pages before submitting
                and choose “Prefer not to answer” wherever it is offered.
            </p>
        </section>
        <p v-if="errorMessage" role="alert">
            {{ errorMessage }}
        </p>
        <p v-if="isLoading" role="status">
            Loading the study…
        </p>
        <button v-else-if="!studyLoaded" @click="load">
            Try again
        </button>
        <template v-else-if="showInitialQuestionnaire">
            <button v-if="backgroundComplete" @click="completeGroupSelection">
                Try saving role again
            </button>
            <InitialQuestionnaire
                v-else
                @complete="completeGroupSelection"
                @cancel="cancelGroupSelection"
            />
        </template>
        <section v-else-if="selectedGroupId === ''" class="selection-panel" aria-labelledby="group-prompt">
            <h2 id="group-prompt" class="selection-intro">
                Choose your role
            </h2>
            <p class="selection-help">
                Select the role you'll use for both question sets. If a researcher has assigned you a role, select that one.
            </p>
            <div class="selection-grid">
                <article v-for="(group, index) in manifest.groups" :key="index" class="selection-card">
                    <div>
                        <h3>{{ group.name }}</h3>
                        <p v-if="group.description">
                            {{ group.description }}
                        </p>
                    </div>
                    <button :aria-label="'Select role: ' + group.name" @click="() => selectGroup( group.id )">
                        Select role
                    </button>
                </article>
            </div>
        </section>
        <section v-else class="selection-panel" aria-labelledby="question-set-prompt">
            <h2 id="question-set-prompt" class="selection-intro">
                Two question sets, one at a time
            </h2>
            <p class="selection-help">
                We'll give you one of the two sets first. After answering it and sharing your feedback,
                you'll continue to the second set. The order is assigned automatically.
            </p>
            <button :disabled="isStarting" :aria-busy="isStarting" @click="startStudy">
                Start / continue the study
            </button>
        </section>
    </div>
</template>

<style lang="scss" scoped>
    @use '@/scss/pages/home.scss';
</style>
