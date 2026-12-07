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
        request
    } from '@janishutz/oidc-login-sdk-browser';
    import router from '@/router';

    let manifest: Ref<Manifest> = ref( {
        'name': 'Unknown Survey',
        'questionSets': [],
        'groups': []
    } );

    const selectedGroupId = ref( '' );
    const showInitialQuestionnaire = ref( false );

    const selectSurvey = ( url: string ) => {
        router.push( '/questions?q=' + url );
    };

    const selectGroup = ( id: string ) => {
        if ( confirm( 'Are you sure that you want to pick this group? You cannot change it later on' ) ) {
            selectedGroupId.value = id;

            showInitialQuestionnaire.value = true;
        }
    };

    const completeGroupSelection = () => {
        showInitialQuestionnaire.value = false;
        request.post( '/user/group', JSON.stringify( {
            'groupId': selectedGroupId.value
        } ) );
    };

    const load = async () => {
        manifest.value = await ( await fetch( '/manifest.json' ) ).json() as Manifest;

        selectedGroupId.value = ( await ( await request.get( '/user/group' ) ).json() ).groupId;
    };

    const filteredManifest: ComputedRef<Manifest> = computed( () => {
        const m = {
            ...manifest.value
        };

        m.questionSets = manifest.value.questionSets.filter( val => val.groups?.includes( selectedGroupId.value ) ?? false );

        return m;
    } );

    load();
</script>

<template>
    <div>
        <InitialQuestionnaire v-model="showInitialQuestionnaire" @complete="completeGroupSelection" />
        <h1>{{ filteredManifest.name }}</h1>
        <div v-if="selectedGroupId === ''">
            <p>Select the group you prefer to be part of</p>
            <div v-for="(group, index) in filteredManifest.groups" :key="index">
                <h4>{{ group.name }}</h4>
                <p>{{ group.description }}</p>
                <button @click="() => selectGroup( group.id )">
                    Join Group
                </button>
            </div>
        </div>
        <div v-for="(survey, index) in filteredManifest.questionSets" v-else :key="index">
            <h2>Question set {{ index + 1 }}</h2>
            <p v-if="survey.description"></p>
            <button @click="() => selectSurvey( survey.url )">
                Open
            </button>
        </div>
    </div>
</template>
