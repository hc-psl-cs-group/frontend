import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export const storeAnswers = async (
    answers: {
        [id: string]: string
    },
    questionSetId: string
) => {
    return await request.put( '/responses/record', JSON.stringify(
        {
            'answers': answers,
            'questionSetId': questionSetId
        }
    ) );
};
