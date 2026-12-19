# 501 MCQs from the "Extra" folder — staged, not live

Branch `501-extra-mcqs`. Nothing here is on `main` and nothing is deployed, so
the live site is unchanged until this branch is merged.

Where they come from: Drive folder **501 Files** (`1WBKR6XrT7iXjGaAJOwaq1u9mYi4zCTLX`)
> **GYN 501** > **Extra**. It is the only folder named "Extra" anywhere in the 501
tree; the other 501 subject folders (MED, SUR, PED, ORTHO, REH, GENETICS) have none.

540 questions are added to `content/501/mcqs.js` under the module `gyn501`
(Obstetrics & Gynecology). They show up in that module's practice panel as four
sets, one per source file, each named exactly as the Drive file is named:

| Set | Questions | Drive file |
| --- | --- | --- |
| MCQ 2026 mid | 485 | `MCQ 2026 mid.pdf` (weeks 4, 5, 7, 9) |
| REV 2025 | 30 | `REV 2025.pdf` (the "Quiz 501 Jan 2025" paper) |
| Answers infertility | 20 | `Answers infertility .pdf` |
| menopause 501 answers | 5 | `menopause 501 answers.pdf` |

The set names are pinned in `js/mcq-sets.js` (`SET_SOURCE_OVERRIDES`), because the
automatic naming strips words like "MCQ", "questions" and "answers" and would
have shown them as "Midterm", "Practice set", "Infertility" and "Menopause".

## Where the answers came from

- The four mid-bank weeks: the printed `Key answer Week N` pages in the same PDF.
  Every question has a key letter, and every key letter is one of its options.
- The Jan 2025 quiz, the infertility set and the menopause quiz: the correct
  option is highlighted in the PDF (pink or yellow). Each question was read by
  measuring the highlight on every option row and taking the single clearly
  marked one. A question with no clear highlight was left out, not guessed.

## What was left out (all listed in `review.csv`)

- **Weeks 2 and 3 of `MCQ 2026 mid.pdf` (230 questions).** That file prints no
  answer key for those two weeks, so they cannot be scored. If they are wanted,
  the answers have to come from the Dr Sara lecture decks.
- **The matching items in `matching mid.pdf` (56 items, numbers 60-115).** That
  file is the answer sheet for the matching blocks: the letters are hand-stamped
  in the left margin, as images, not text. Readable by eye if you want them.
- **`CPD , abnormal uterine action questions .pdf` (25 items)** and
  **`Pre eclampsia questions .pdf` (47 items)**: question sheets only. No option
  is marked anywhere in either file and there is no key page, so nothing in them
  can be scored.
- **`FINAL MCQ` and `OSCE` inside Extra are empty folders.** `Incision answers`
  holds seven OSCE station write-ups, not MCQs.

## Note for whoever merges this

Branch `drsarah-gyn-mcqs` carries the same 540 questions under 402 (`gyna402`)
with topic-based set names. This branch is the 501 placement he asked for and
the Drive-file naming, so merging both would duplicate the bank. Merge this one,
or take the questions from here and drop the 402 copy.

To look at it before merging: `git checkout 501-extra-mcqs`, run the site locally,
open 501 and then Obstetrics & Gynecology.
