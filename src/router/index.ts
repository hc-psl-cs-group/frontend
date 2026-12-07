import {
    createRouter,
    createWebHistory
} from 'vue-router';
import {
    useAuthStore
} from '@/stores/authstore';

const router = createRouter( {
    'history': createWebHistory( import.meta.env.BASE_URL ),
    'routes': [
        {
            'path': '/',
            'name': 'home',
            'component': () => import( '@/views/StartPage.vue' ),
            'meta': {
                'title': 'Home',
                'auth': false
            }
        },
        {
            'path': '/auth',
            'name': 'auth',
            'component': () => import( '@/views/AuthView.vue' ),
            'meta': {
                'title': 'Auth',
                'auth': false
            }
        },
        {
            'path': '/app',
            'name': 'app',
            'component': () => import( '@/views/QuestionnaireSelectPage.vue' ),
            'meta': {
                'title': 'Question sets',
                'auth': true
            }
        },
        {
            'path': '/questions',
            'name': 'questions',
            'component': () => import( '@/views/QuestionnaireView.vue' ),
            'meta': {
                'title': 'Questionnaire',
                'auth': true
            }
        }
    ]
} );

router.beforeEach( to => {
    const store = useAuthStore();

    if ( to.meta.auth && !store.isAuth ) {
        return {
            'name': 'auth'
        };
    } else if ( ( to.name === 'home' || to.name === 'auth' ) && store.isAuth ) {
        return {
            'name': 'app'
        };
    }
} );

router.afterEach( to => {
    window.scrollTo( {
        'top': 0,
        'behavior': 'smooth'
    } );
    document.title = to.meta.title ? to.meta.title + ' - SPARQ' : 'SPARQ Questionnaire';
    // NProgress.done();
} );

export default router;
