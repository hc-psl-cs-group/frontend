<script setup lang="ts">
    import * as sdk from '@janishutz/oidc-login-sdk-browser';
    import {
        onMounted,
        ref
    } from 'vue';
    import router from '@/router';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const isLoggingIn = ref( true );
    const store = useAuthStore();

    const check = async ( force?: boolean ) => {
        isLoggingIn.value = true;

        try {
            store.isAuth = await sdk.auth.check( force ? 'force=true' : undefined );

            if ( store.isAuth )
                isAuthorizedHandler();
        } catch ( e ) {
            if ( e instanceof sdk.request.AuthError ) {
                throw e;
            } else if ( ( e as Error ).message === 'ERR_402' ) {
                console.log( 'Error' );
            }
        }

        isLoggingIn.value = false;
    };

    const isAuthorizedHandler = () => {
        if ( localStorage.getItem( 'close-tab' ) === 'true' ) {
            localStorage.setItem( 'reauth-ok', 'true' );
            localStorage.removeItem( 'close-tab' );

            return window.close();
        }

        router.push( '/app' );
    };

    const login = () => {
        if ( isLoggingIn.value ) return;

        isLoggingIn.value = true;
        sdk.auth.login();
        isLoggingIn.value = false;
    };

    const version = ( import.meta.env.VITE_GIT_REF ? ( import.meta.env.VITE_GIT_REF as string ).slice( 0, 10 ) : 'dev' ) + ( import.meta.env.PROD ? '-prod' : '-dev' );
    const gitRef = import.meta.env.VITE_GIT_REF;

    onMounted( check );
</script>

<template>
    <div class="home-page">
        <section class="welcome-panel panel" aria-labelledby="welcome-title">
            <h1 id="welcome-title">
                Welcome to the SPARQ study
            </h1>
            <p class="welcome-tagline">
                Thank you for taking part. We're studying how people experience and answer questions about cybersecurity at work.
            </p>
            <div class="welcome-instruction">
                <p>
                    You'll complete two question sets and give feedback after each.
                    Please answer honestly, based on what you would most likely do in each situation.
                </p>
                <p>
                    The wider project explores how employees and managers can work together to improve cybersecurity culture.
                </p>
            </div>
            <button
                class="fancy-button"
                :disabled="isLoggingIn"
                :aria-busy="isLoggingIn"
                @click="login"
            >
                Log in / Sign up
            </button>
            <p class="cookie-note">
                Functional cookies will be used to provide login
            </p>
        </section>
        <div class="welcome-footer">
            <img src="https://cdn.janishutz.com/logo.jpg" alt="janishutz Logo">
            <a :href="gitRef ? 'https://github.com/hci-group-15/frontend/compare/' + gitRef + '...main' : 'https://github.com/hci-group-15/frontend'" target="_blank">
                <i class="fa-solid fa-code-branch" aria-hidden="true"></i>
                frontend {{ version }}
            </a>
        </div>
    </div>
</template>

<style lang="scss" scoped>
    @use '@/scss/pages/home.scss';
</style>
