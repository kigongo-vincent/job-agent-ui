# Publishing the extension

Once it's in the Chrome Web Store, people add it with one click and Chrome keeps it up to date. Raising the version and pushing to `main` is then the whole release.

## Every release

1. Change `extension/`, then run `pnpm extension bump` (or `bump minor`).
2. Push to `main`. The Extension workflow sends it to the store for review.

## Setting it up, once

1. Register at the [developer dashboard](https://chrome.google.com/webstore/devconsole) and turn on 2-step verification for that Google account.
2. Run `pnpm extension pack` and upload the zip from `dist-extension/` as a new item. The first upload can't be automated.
3. Fill in the listing and privacy tabs with the text below, add at least one screenshot (1280×800), and submit it.
4. Put the listing's address in `VITE_EXTENSION_STORE_URL` once it's approved. Njia then shows **Add to Chrome** instead of the manual steps.
5. For automatic releases: in Google Cloud, enable the Chrome Web Store API, create a service account and a JSON key for it, and add the account's email in the developer dashboard under Account. In this repository's GitHub settings, add the key as the secret `CWS_SERVICE_ACCOUNT`, and `CWS_PUBLISHER_ID` and `CWS_ITEM_ID` as variables.

People who loaded it by hand must remove that copy when they add the store's.

## Listing

**Name:** Njia

**Summary:** Fills in job application forms you open from Njia. You send them, or press Play in Njia to have them sent.

**Description:** Njia fills in job application forms with the answers and documents in your Njia account. Open a job's form from Njia and it's filled in for you to check and send. Or press Play, and Njia goes through your waiting applications one by one, sends them, and stops whenever a site needs you. It never types passwords or passes security checks. You need a Njia account.

**Category:** Workflow & Planning

## Privacy tab

**Single purpose:** Filling in and sending job application forms that the user opens from their Njia account.

**scripting:** Reads the questions on an application form the user opened from Njia, fills in their answers, and shows a small panel saying what is happening.

**storage:** Remembers, until the browser closes, which tabs were opened from Njia, so that no other tab is touched.

**Host permissions:** Employers host application forms on any domain, so the sites can't be listed in advance. The extension only acts in frames inside Njia and in tabs opened from Njia.

**Remote code:** No.

**Data used:** Personally identifiable information, and website content (the form's questions). Not sold, not used for anything other than the single purpose, not used for credit decisions.

**Privacy policy:** https://njia.bvrdesign.africa/extension-privacy.html
