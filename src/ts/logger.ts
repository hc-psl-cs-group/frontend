import flaglogr from '@flaglogr/js';

const logPage = ( questionnaireId: string, pageIdx: number ) => {
    flaglogr.log( 'change-page', {
        'questionnaire': questionnaireId,
        'pageIdx': pageIdx
    } );
};

const logStartQuestionnaire = ( questionnaireId: string, setNumber: number ) => {
    flaglogr.log( 'start-questionnaire', {
        'setNumber': setNumber,
        'questionnaire': questionnaireId
    } );
};

const logAnswerQuestion = ( questionnaireId: string, questionId: string ) => {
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
