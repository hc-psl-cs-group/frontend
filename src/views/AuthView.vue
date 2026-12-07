<script setup lang="ts">
    import {
        ref
    } from 'vue';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';
    import router from '@/router';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const username = ref( '' );
    const pw = ref( '' );
    const store = useAuthStore();

    const check = async () => {
        try {
            store.isAuth = ( await request.get( '/auth/v2/check' ) ).ok;

            if ( store.isAuth )
                isAuthorizedHandler();
        } catch ( e ) {
            if ( !( e instanceof request.AuthError ) ) {
                throw e;
            }
        }
    };

    const isAuthorizedHandler = () => {
        if ( localStorage.getItem( 'close-tab' ) === 'true' ) {
            localStorage.setItem( 'reauth-ok', 'true' );
            localStorage.removeItem( 'close-tab' );

            return window.close();
        }

        router.push( '/app' );
    };

    const login = async () => {
        if ( username.value.length < 4 || pw.value.length < 4 ) return alert( 'Username or password too short' );

        if ( username.value.length > 128 || pw.value.length > 128 ) return alert( 'Username or password too long' );

        try {
            const res = await request.post( '/auth/v2/login', JSON.stringify( {
                'pass': pw.value,
                'username': username.value
            } ) );

            if ( res.ok ) {
                store.isAuth = true;
                router.push( '/app' );
            } else {
                alert( 'Login failed' );
            }
        } catch ( e ) {
            if ( e instanceof request.AuthError )
                alert( 'Password or username incorrect' );
            else
                alert( 'Login failed' );
        }
    };

    const signup = async () => {
        if ( username.value.length < 4 || pw.value.length < 4 ) return alert( 'Failed to sign up. Password or username is too short' );

        if ( username.value.length > 128 || pw.value.length > 128 ) return alert( 'Username or password too long' );

        const res = await request.post( '/auth/v2/signup', JSON.stringify( {
            'pass': pw.value,
            'username': username.value
        } ) );


        if ( res.ok ) {
            store.isAuth = true;
            router.push( '/app' );
        } else if ( res.status === 409 )
            alert( 'User with this username exists already' );
        else
            alert( 'Signup failed' );
    };

    check();
</script>

<template>
    <div class="auth-page">
        <div>
            <label for="username">Username</label>
            <input id="username" v-model="username" type="text">

            <label for="pw">Password</label>
            <input id="pw" v-model="pw" type="password">

            <div>
                <button @click="login">
                    Login
                </button>
                <button @click="signup">
                    Sign up
                </button>
            </div>
        </div>
    </div>
</template>

<style lang="scss" scoped>
    @use '@/scss/pages/auth.scss';
</style>
