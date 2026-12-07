# Developer notes
> [!NOTE]
> This repo has strict code quality controls in place that will automatically block your PR if they don't pass.
> What this means: You may need to fix some of the issues that the automatic code style review brings up (most are auto-fixed though).

> [!WARNING]
> Before you get started, I ***STRONGLY*** recommend you read through this readme carefully.

Please note the starter code was "stolen" from https://github.com/janishutz/MusicPlayer (developed by one of the members of the group)

## Development

### Synchronizing survey questions

The source of truth for the three scenario sets is the docs repository's
`question_sets/2_generic_situations.md`, `3_ml_engineer_situations.md`,
`4_sales_situations.md` and `category_hierarchy.json`. Use the docs checkout containing
the agreed hierarchy (`fix/dashboard-category-hierarchy` until merged):

```sh
npm run sync:surveys -- --docs /path/to/docs
npm run check:surveys -- --docs /path/to/docs
```

These commands require Python 3 and generate the three `public/surveys/*_situations.json`
files plus `public/surveys/category_hierarchy.json`. The check command makes no changes
and fails if the assets differ from the docs. Validate with `npm run build` and
`npm run lint` before committing.

Each set contains 30 scenarios and the separate `HP1` quality check. The generator
preserves the existing question order, set descriptions and follow-up questions.
It copies the question wording and answer choices exactly, including the original
wording of question 30; it does not publish answer scores or quality-check flags.
The generated files use this checkout's relative JSON schema.

The frontend loads these JSON files directly to display the questions. Classification
metadata matches the `dashboard-fixes` dashboard: item 9 is in Information handling,
and items 28 and 30 are in Training and policy. The nine existing category labels and
four parent groups are retained, with separate leadership (26–27) and monitoring (29)
indicators under Security culture. `sourceCategory` retains the historical grouping.
This metadata is not rendered as a participant prompt; the survey still randomizes
questions and answers and keeps “Prefer not to answer” last. HP1 has no category.

### Getting Started with WebDev
Learning Vue:
- [Official Docs](https://vuejs.org/guide/introduction.html)
- Docs here
- [MDN Docs](https://developer.mozilla.org/en-US/)
- [MusicPlayer](https://github.com/janishutz/MusicPlayer/tree/dev/web) by @janishutz (as a reference for implementation)
- [EYE-TAP frontend](https://github.com/eye-tap/frontend) (as a reference for implementation)
- Any other docs online
- [FontAwesome](https://fontawesome.com/search?ic=free-collection)


### Linter and type checker runs on PRs
To keep the code style consistent, on every pull request, a GitHub action will run formatting your code if you haven't done so already.
It will also run a type check and ***NO PR WITH FAILING TESTS*** will be merged (into `main`).


### Running linter and type checker
You may run the linter and type-checker using the shipped `run-lint.sh` script.

If you also occasionally use the `dev-container-node` image or have `node` and `npm` installed locally, you may run the following commands in the shell:
```bash
npm run type-check && npm run lint-fix
```

The questionnaire regression checks run without a backend and do not send study data:
```bash
npm test
```
They cover question and answer preservation, both assigned orders, five-question pagination,
background questions, submission failures, both sets and their feedback,
and neutral participant-facing labels across every study phase.
Use `npm run build` for the production build and type check. A browser review is still
needed for visual layout, keyboard interactions, and mobile sizing.


### Study flow

This branch incorporates the background questions, event logging, response helper and
logout from PR #20 (head `27e0895`) into the revised interface. After role selection and
background questions, one start action assigns the two eligible sets in random order.
The participant sees only set numbers, including in feedback, and uses `/questions`
without condition names in the URL. Source files and backend IDs retain the original
condition mapping for analysis; the client assets are not a secrecy boundary.

Participant instructions ask for experience or likely behaviour in the situation
described, considering both protecting information and getting work done. All three
scenario sets use the same introduction; neither secure nor less secure answers are
encouraged. Keep this wording consistent across participants and sets, and record any
revision if data collection has already started. Question wording and answer options
are unchanged by this instruction update.

The assigned order and completed steps last for the current browser tab in
`sessionStorage`. Refreshing does not reassign the order. Unsubmitted answers are not
persisted. For separate participants on a shared computer, log out and start a new tab.
Order is randomized independently, not balanced across the whole participant sample.
Start events include `setNumber` so analysts can recover presentation order.

Scenario answers still use their original `questionSetId`. Background answers use
`start-questions`. Post-set feedback uses `<original set name> - feedback`, so it cannot
replace scenario answers in a backend that upserts by questionnaire ID. All saves are
awaited and checked before advancing; failures keep the current step available for retry.
Verify the backend accepts these feedback IDs and exports both records before live data
collection. Live backend persistence still needs an integration check.

The supplied milestone protocol also mentions SUS and a final preference comparison.
The existing feedback instrument has not been replaced or extended with SUS;
`study_final_questions.json` remains outside this flow. Agree how these measures and
consent will be administered before collecting study data. The login and logging code
alone does not establish anonymity, so the interface does not promise it.

The app always uses real authentication, response saving and event logging. Local
testing uses `http://localhost:8080` unless `VITE_BACKEND_URL` is set. There is no
simulated submission mode. The backend must allow the local frontend origin and its
login callback before a complete local study session can be tested.

### Dev environment setup
The included Compose service starts the frontend. Run the study backend separately,
or configure `VITE_BACKEND_URL` to use an existing backend.

```bash
docker compose up -d
```


#### Running with locally installed tools
***This section also applies if you use the `dev-container-node` instead of the `compose` file.***

Install the dependencies using
```bash
npm i
```
then start the development server of `vite` using
```bash
npm run dev
```
For spinning up the backend without docker, see the backend repo.


#### Running with `dev-container-node`
Run the following command with docker installed to get a container with the same dependencies installed as runner, but with a shell instead:
```bash
docker run -it -p 8081:8081 --name prototype -v .:/mnt ghcr.io/janishutz/dev-container-node
```
To launch the container again later, you can use
```bash
docker start -i prototype
```
or to start the container and removing it whenever you exit it:
```bash
docker run -it -p 8081:8081 --rm -v .:/mnt ghcr.io/janishutz/dev-container-node
```

#### Details
The following environment variables can be set during development:
```env
VITE_BACKEND_URL=<url> # To set the backend URL to anything other than http://localhost:8080
```
