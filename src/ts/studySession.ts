import type {
    Manifest
} from '@/ts/form';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export type StudyPhase = 'questions' | 'feedback' | 'between-sets' | 'complete';

export interface StudySession {
    'version': 1;
    'groupId': string;
    'sets': Manifest['questionSets'];
    'setIndex': number;
    'phase': StudyPhase;
}

interface QuestionSetResponse {
    'questionSet': string;
}

const STORAGE_KEY = 'sparq-study-session-v1';

// Only assignment and progress are stored here, never participant responses.
export const readStudySession = async (): Promise<StudySession | null> => {
    const saved = sessionStorage.getItem( STORAGE_KEY );

    if ( saved ) {
        try {
            const session = JSON.parse( saved ) as StudySession;

            if ( session.version !== 1 || typeof session.groupId !== 'string'
                || !Array.isArray( session.sets ) || session.sets.length !== 2
                || !session.sets.every( set => typeof set.name === 'string'
                    && typeof set.url === 'string' && set.url.startsWith( '/surveys/' ) )
                || session.sets[0]?.url === session.sets[1]?.url
                || ![
                    0,
                    1
                ].includes( session.setIndex )
                || ![
                    'questions',
                    'feedback',
                    'between-sets',
                    'complete'
                ].includes( session.phase )
                || ( session.phase === 'between-sets' && session.setIndex !== 0 )
                || ( session.phase === 'complete' && session.setIndex !== 1 ) ) return null;

            return session;
        } catch {
            return null;
        }
    } else {
        try {
            // Check that user has group
            const groupId: string = ( await ( await request.get( '/user/group' ) ).json() ).groupId;

            if ( groupId === '' ) return null;

            // Responses + manifest
            const res = await ( await request.get( '/responses/get' ) ).json() as QuestionSetResponse[];
            const manifest = await ( await fetch( '/manifest.json' ) ).json() as Manifest;
            const sets = manifest.questionSets.filter( set => set.groups?.includes( groupId ) );

            if ( res.length <= 1 ) return null;

            // Map completed sessions
            const ids = res.map( v => v.questionSet );
            const isReversed = ids[ 1 ] !== sets[ 0 ]!.name;
            // FIX: Reversed is not computed correclty
            const phase: StudyPhase = ids.length >= 5
                ? 'complete'
                : ids.length === 3
                    ? 'between-sets'
                    : ( ids.length - 1 ) % 2 === 0
                        ? 'questions'
                        : 'feedback';
            const setIndex = Math.floor( ids.length / 2 ) - 1;

            console.log( 'isReversed', isReversed, 'phase', phase, 'setIndex', setIndex );

            const conf: StudySession = {
                'version': 1,
                'groupId': groupId,
                'phase': phase,
                'setIndex': setIndex,
                'sets': isReversed ? [ ...sets ].reverse() : sets
            };

            console.log( 'session', conf );

            return conf;
        } catch {
            return null;
        }
    }
};

export const saveStudySession = ( session: StudySession ) => {
    sessionStorage.setItem( STORAGE_KEY, JSON.stringify( session ) );
};

export const prepareStudySession = async ( manifest: Manifest, groupId: string ): Promise<StudySession> => {
    const sets = manifest.questionSets.filter( set => set.groups?.includes( groupId ) );

    if ( sets.length !== 2 || sets[0]?.url === sets[1]?.url ) {
        throw new Error( 'The study requires two question sets for this role.' );
    }

    const existing = await readStudySession();

    console.log( 'existing', existing, 'groupId', groupId, 'sets', sets );

    if ( existing?.groupId === groupId
        && existing.sets.every( assigned => {
            return sets.some( set => {
                console.log( set.url, assigned.url, set.url === assigned.url );
                console.log( set.name, assigned.name, set.name === assigned.name );

                return set.url === assigned.url && set.name === assigned.name;
            } );
        } ) ) {
        console.log( 'Existing' );

        return existing;
    }

    const session: StudySession = {
        'version': 1,
        'groupId': groupId,
        'sets': Math.random() < 0.5 ? sets : [ ...sets ].reverse(),
        'setIndex': 0,
        'phase': 'questions'
    };

    saveStudySession( session );

    return session;
};

export const clearStudySession = () => {
    sessionStorage.removeItem( STORAGE_KEY );
};
