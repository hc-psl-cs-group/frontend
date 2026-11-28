import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export const storeAnswers = (
    answers: {
        [id: string]: string
    },
    questionSetId: string
) => {
    request.put( '/responses/record', JSON.stringify(
        {
            'answers': answers.value,
            'questionSetId': questionSetId
        }
    ) );
};
