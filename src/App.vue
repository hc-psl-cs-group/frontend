<script setup lang="ts">
    import {
        Notifications
    } from '@kyvg/vue3-notification';
    import {
        RouterView
    } from 'vue-router';
    import {
        auth
    } from '@janishutz/oidc-login-sdk-browser';
    import {
        clearStudySession
    } from '@/ts/studySession';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const store = useAuthStore();

    const logout = () => {
        if ( confirm( 'Do you want to log out?' ) ) {
            clearStudySession();
            auth.logout();
        }
    };
</script>

<template>
    <div id="main">
        <a class="skip-link" href="#content">Skip to content</a>
        <notifications
            position="top center"
            :duration="5000"
            class="notifications"
            style="top: 20px;"
            width="400px"
            :max="3"
        />
        <header class="site-header">
            <div class="site-brand">
                <div>
                    <strong>SPARQ</strong>
                    <small>cyberSecurity Perception and Awareness through a Role-based Questionnaire</small>
                </div>
            </div>
            <button v-if="store.isAuth" class="secondary-button" @click="logout">
                Log out
            </button>
        </header>
        <main id="content" tabindex="-1">
            <router-view v-slot="{ Component, route }">
                <transition :name="route.meta.transition ? String( route.meta.transition ) : 'fade'" mode="out-in">
                    <component :is="Component" />
                </transition>
            </router-view>
        </main>
        <footer class="site-footer">
            ETH Zurich · Cybersecurity Culture Group · Human Centered Privacy and Security Lab
        </footer>
    </div>
</template>

<style lang="scss">
@include gen-theme(':root', $theme-purple-light);
</style>
