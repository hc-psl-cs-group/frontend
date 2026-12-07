import flaglogr from '@flaglogr/js';

const logPage = ( questionnaireId: string, pageIdx: number ) => {
    flaglogr.log( 'change-page', {
        'questionnaire': questionnaireId,
        'pageIdx': pageIdx
    } );
};

const logStartQuestionnaire = ( questionnaireId: string ) => {
    flaglogr.log( 'start-questionnaire', {
        'questionnaire': questionnaireId
    } );
};

const logAnswerQuestion = ( questionnaireId: string, questionId: string ) => {
    console.log( 'question answered:', questionId );
    flaglogr.log( 'question-answered', {
        'questionnaire': questionnaireId,
        'question': questionId
    } );
};

const logEndQuestionnaire = ( questionnaireId: string ) => {
    flaglogr.log( 'end-questionnaire', {
        'questionnaire': questionnaireId
    } );
};

const logEndFollowUpQuestionnaire = ( questionnaireId: string ) => {
    flaglogr.log( 'end-followup', {
        'questionnaire': questionnaireId
    } );
};

export default {
    logPage,
    logStartQuestionnaire,
    logEndQuestionnaire,
    logAnswerQuestion,
    logEndFollowUpQuestionnaire
};
