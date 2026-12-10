<script setup lang="ts">
    import {
        type Ref,
        ref
    } from 'vue';
    import InitialQuestionnaire from '@/components/elements/InitialQuestionnaire.vue';
    import type {
        Manifest
    } from '@/ts/form';
    import SwitchOption from '@/components/elements/SwitchOption.vue';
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
    const agreeToEthics = ref( false );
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
            await prepareStudySession( manifest.value, selectedGroupId.value );
            await router.push( '/questions' );
        } catch {
            errorMessage.value = 'We could not start the study. Please try again, or ask the researcher for help.';
        } finally {
            isStarting.value = false;
        }
    };

    const selectGroup = ( id: string ) => {
        if ( !agreeToEthics.value ) return alert( 'Please agree to the ethics agreement before continuing.' );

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
                This part of the study explores cybersecurity culture at work, including how everyday decisions
                about protecting information relate to business needs and getting work done.
                You'll complete two question sets and give feedback after each.
                Please answer honestly, based on your experience and what you would realistically do.
            </p>
            <p>
                Use the same work role for both sets. Read each situation carefully and consider any deadlines,
                responsibilities or practical constraints described. Choose the answer closest to your experience
                or likely actions, even if it differs from what you think is expected.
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
                If you've been assigned a role, please select that one, else pick the one you feel more closely resembles your actual role.
            </p>
            <p>
                By continuing you agree to the <a href="/ethics-agreement.pdf" target="_blank">Ethics Agreement</a>
            </p>
            <SwitchOption v-model="agreeToEthics" text="I agree to the ethics agreement" />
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
