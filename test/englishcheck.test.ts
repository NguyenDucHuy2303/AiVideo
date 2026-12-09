import assert from "node:assert/strict";
import { test } from "node:test";
import { englishWords, loadDict, runTogether } from "../src/audio/englishcheck.ts";
import { cardinal, numbersInWords, year } from "../src/tts/numwords-en.ts";

test("numbers in words: amounts, years, decimals", () => {
  assert.equal(cardinal(5000), "five thousand");
  assert.equal(cardinal(1_250_042), "one million two hundred fifty thousand forty-two");
  assert.equal(year(1783), "seventeen eighty-three");
  assert.equal(year(1905), "nineteen oh five");
  assert.equal(numbersInWords("about 5,000 to 6,000"), "about five thousand to six thousand");
  assert.equal(numbersInWords("in 1783, 3.5 km"), "in seventeen eighty-three, three point five km");
});

test("cries, stutters and made-up words are not judged; real words are", async () => {
  await loadDict();
  assert.deepEqual(englishWords("Rrrrrr! I sound just like Miso!"), englishWords("Ar-rah-rah-rah-rah-rah, I sound just like Missou."));
  assert.deepEqual(englishWords("Boy-un-see!"), []);
  assert.deepEqual(englishWords("Ooh! Hooray!"), []);
  assert.deepEqual(englishWords("Like this! Rrrrip!"), englishWords("Like this R-R-R-Rip."));
  assert.deepEqual(englishWords("Bye-bye, fish!"), ["bye", "bye", "fish"]);
  assert.deepEqual(englishWords("5,000 degrees"), englishWords("5000 degrees"));
});

test("sounds run together: same line said as other words, but one vowel off is not", () => {
  assert.equal(runTogether("puːp daɪs"), runTogether("puːpt aɪs"));
  assert.equal(runTogether("baɪ bɛɹi fænz"), runTogether("baɪ bæɹi fænz"));
  assert.notEqual(runTogether("lʊk æt ðə bɛd"), runTogether("lʊk æt ðə bæd"));
});
