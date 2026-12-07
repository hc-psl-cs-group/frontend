export interface Question {
    /**
     * The question that will be displayed to the user
     */
    'question': string;

    /**
     * Any further explanation that is needed for the user to understand the question. Smaller font
     */
    'explanation'?: string;

    /**
     * The type of response to get
     */
    'type': 'radio' | 'multiple' | 'short-text' | 'textarea' | 'page-break';

    /**
     * The options the user can pick from, ignored if short-text or textarea
     */
    'options'?: string[];

    /**
     * ID of the question. Must be unique
     */
    'id': string;

    /**
     * Shared dashboard classification metadata, not displayed in the participant survey
     */
    'category'?: string;
    'sourceCategory'?: string;
    'group'?: string;
    'indicator'?: string | null;

    /**
     * Question to link this to. Optional
     */
    'linkedQuestionId'?: string;
}

export interface QuestionSet {
    'name': string;
    'questions': Question[];
    'description'?: string;
    'followUpQuestions'?: Question[];
}

export interface Manifest {
    'name': string;
    'questionSets': {
        'name': string;
        'description'?: string;
        'url': string;
        'groups'?: string[];
    }[];
    'description'?: string;
    'groups': {
        'name': string;
        'description'?: string;
        'id': string;
    }[]
}
