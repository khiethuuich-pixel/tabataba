import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleSheetEditUrl,
  buildGoogleSheetEmbedUrl,
  extractGoogleSheetGid,
  extractGoogleSheetId,
} from './googleSheetUrl';

const SAMPLE_ID = '135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY';

test('extractGoogleSheetId accepts raw IDs and valid docs.google.com URLs and rejects unsafe inputs', () => {
  assert.equal(extractGoogleSheetId(SAMPLE_ID), SAMPLE_ID);
  assert.equal(
    extractGoogleSheetId(`https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?gid=12345#gid=12345`),
    SAMPLE_ID
  );
  assert.equal(
    extractGoogleSheetId(`https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?usp=sharing`),
    SAMPLE_ID
  );
  assert.equal(extractGoogleSheetId('https://docs.google.com/spreadsheets/d/e/2PACX-1vTestPublishedOnly/pubhtml'), '');
  assert.equal(extractGoogleSheetId('javascript:alert(1)'), '');
  assert.equal(extractGoogleSheetId('https://evil.example.com/spreadsheets/d/' + SAMPLE_ID), '');
  assert.equal(extractGoogleSheetId('short'), '');
});

test('extractGoogleSheetGid and URL builders produce clean live edit and embed links', () => {
  assert.equal(
    extractGoogleSheetGid(`https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?gid=98765#gid=98765`),
    '98765'
  );
  assert.equal(extractGoogleSheetGid(SAMPLE_ID), '');

  assert.equal(
    buildGoogleSheetEditUrl(SAMPLE_ID),
    `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`
  );
  assert.equal(
    buildGoogleSheetEditUrl(SAMPLE_ID, '98765'),
    `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit#gid=98765`
  );
  assert.equal(
    buildGoogleSheetEmbedUrl(SAMPLE_ID, 'full'),
    `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`
  );
  assert.equal(
    buildGoogleSheetEmbedUrl(SAMPLE_ID, 'minimal', '98765'),
    `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?rm=minimal#gid=98765`
  );
  assert.equal(buildGoogleSheetEmbedUrl('not-valid', 'full'), '');
});
