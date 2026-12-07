import '@fortawesome/fontawesome-free/css/all.css';
import './scss/main.scss';
import App from './App.vue';
import Notifications from '@kyvg/vue3-notification';
import {
    configure
} from '@janishutz/oidc-login-sdk-browser';
import {
    createApp
} from 'vue';
import {
    createPinia
} from 'pinia';
import flaglogr from '@flaglogr/js';
import router from './router';


// Detect backend URL
let backendURL: string;

if ( import.meta.env.PROD ) {
    backendURL = import.meta.env.VITE_BACKEND_URL ?? ( location.protocol + '//api.' + location.host );
} else {
    backendURL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:8080';
}

configure( {
    'backendURL': new URL( backendURL ),
    'defaultAuthErrorResolution': 'resolve',
    'authErrorEvent': 'autherror',
    'throwOnNotOkResponse': false
} );

flaglogr.init( {
    'apiKey': '',
    'backendUrl': new URL( backendURL ),
    'loggingEndpoint': '/user/log',
    'sendCookies': true
}, 5 );

const app = createApp( App );

app.use( createPinia() );
app.use( router );
app.use( Notifications );

app.mount( '#app' );

// TODO: update interval to be slower
flaglogr.init( {
    'apiKey': '',
    'backendUrl': new URL( backendURL ),
    'loggingEndpoint': '/user/log',
    'sendCookies': true
}, 5 );
