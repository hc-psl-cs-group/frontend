import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export const storeAnswers = async (
    answers: {
        [id: string]: string
    },
    questionSetId: string
) => {
    const response = await request.put( '/responses/record', JSON.stringify(
        {
            'answers': answers,
            'questionSetId': questionSetId
        }
    ) );

    if ( !response.ok ) throw new Error( 'Could not save answers' );

    return response;
};
