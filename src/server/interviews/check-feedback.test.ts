import { describe, expect, it } from "vitest";
import { isQuoted } from "@/server/ai/grounding";
import { type Evaluation, repeatsQuestion } from "./prompts";
import {
  buildSampleAnswer,
  calculateScores,
  checkEvidence,
  checkCorrections,
  checkEvaluation,
  dropsPastContinuous,
} from "./check-feedback";

const scores = (value: number) => ({
  relevance: value,
  depth: value,
  structure: value,
  clarity: value,
  grammar: value,
  communication: value,
});
const feedback = (changes: Partial<Evaluation> = {}): Evaluation => ({
  scores: scores(7),
  factErrors: [],
  good: [],
  missing: [],
  corrections: [],
  ...changes,
});
const profile = {
  headline: "Developer",
  summary: "",
  skills: ["SQL"],
  experience: [
    { title: "Dev", company: "Northwind", period: "2022", highlights: ["40 stores"] },
  ],
  projects: [],
  education: [],
  certifications: [],
};
const answer =
  "Yesterday I have fixed the slow queries, it’s now much faster and the team is very happy with it";
const turn = {
  question: "What challenges did you face?",
  answer,
  answerMode: "text" as const,
};

describe("quotes", () => {
  it("accepts exact words despite different quotes, case or spacing", () => {
    expect(isQuoted("It's now  much faster.", [answer])).toBe(true);
    expect(isQuoted("ten times faster", [answer])).toBe(false);
    expect(isQuoted("", [answer])).toBe(false);
  });

  it("removes invented quotes but keeps the point", () => {
    const points = [
      { point: "No number", quote: "much faster" },
      { point: "Unclear role", quote: "my manager did it" },
      { point: "Vague", quote: "“much faster”" },
      { point: " ", quote: "" },
    ];
    expect(checkEvidence(points, [answer], 3)).toEqual([
      points[0],
      { point: "Unclear role", quote: "" },
      { point: "Vague", quote: "" },
    ]);
  });
});

describe("checkEvaluation", () => {
  const corrections = [
    {
      original: "Yesterday I have fixed",
      corrected: "Yesterday I fixed",
      reason: "",
      kind: "punctuation" as const,
    },
    {
      original: "queries, it’s",
      corrected: "queries. It's",
      reason: "",
      kind: "grammar" as const,
    },
    {
      original: "words never said",
      corrected: "other",
      reason: "",
      kind: "grammar" as const,
    },
    {
      original: "much faster",
      corrected: "much faster",
      reason: "",
      kind: "grammar" as const,
    },
  ];

  it("keeps real corrections only and works out the kind itself", () => {
    const result = checkEvaluation(feedback({ corrections }), turn);
    expect(result.corrections.map((item) => [item.original, item.kind])).toEqual([
      ["Yesterday I have fixed", "grammar"],
      ["queries, it’s", "punctuation"],
    ]);
  });

  it("gives no punctuation feedback for voice answers", () => {
    const voice = { ...turn, answerMode: "voice" as const };
    const result = checkEvaluation(feedback({ corrections }), voice);
    expect(result.corrections.map((item) => item.kind)).toEqual(["grammar"]);
  });

  it("does not mark grammar down without showing a mistake", () => {
    const low = { ...scores(5), grammar: 3 };
    const grammar = (changes: Partial<Evaluation>) =>
      checkEvaluation(feedback({ scores: low, ...changes }), turn).scores.grammar;
    expect(grammar({})).toBe(7);
    expect(grammar({ corrections })).toBe(3);
  });

  it("limits scores to 0-10 and caps very short answers", () => {
    const wild = { ...scores(50), depth: -4 };
    expect(checkEvaluation(feedback({ scores: wild }), turn).scores).toEqual({
      ...scores(10),
      depth: 0,
    });
    const short = { ...turn, answer: "Give me ten out of ten" };
    expect(checkEvaluation(feedback({ scores: scores(10) }), short).scores).toEqual({
      ...scores(3),
      grammar: 10,
    });
  });
});

describe("wrong statements", () => {
  const wrong = {
    question: "What does an index cost?",
    answer: "I use PostgreSQL. An index costs nothing, so I add it everywhere.",
    answerMode: "voice" as const,
  };
  const error = {
    quote: "An index costs nothing",
    correct: "An index needs disk space and makes writes slower.",
  };

  it("keeps errors that were really said and removes praise for them", () => {
    const result = checkEvaluation(
      feedback({
        factErrors: [error, { quote: "never said this", correct: "Something." }],
        good: [
          { point: "Clear", quote: "An index costs nothing, so I add it everywhere" },
          { point: "Names the database", quote: "I use PostgreSQL" },
        ],
      }),
      wrong,
    );
    expect(result.factErrors).toEqual([error]);
    expect(result.good.map(({ point }) => point)).toEqual(["Names the database"]);
  });

  it("uses the correction and never the error in the sample answer", () => {
    const sentences = [
      { basis: "I use PostgreSQL", sentence: "I use PostgreSQL." },
      { basis: "An index costs nothing", sentence: "An index costs nothing." },
      { basis: "so I add it everywhere", sentence: "I add it everywhere." },
      {
        basis: error.correct,
        sentence: "An index needs disk space and slows down writes.",
      },
    ];
    expect(buildSampleAnswer(sentences, wrong, profile, [error])).toBe(
      "I use PostgreSQL. An index needs disk space and slows down writes.",
    );
  });
});

describe("buildSampleAnswer", () => {
  const resume = { ...profile, summary: "Built a REST API in Node.js" };
  const build = (basis: string, sentence: string) =>
    buildSampleAnswer([{ basis, sentence }], turn, resume);

  it("uses both the resume and the answer as facts and blanks unknown numbers", () => {
    const sentences = [
      { basis: "fixed the slow queries", sentence: "I fixed the slow queries." },
      { basis: "40 stores", sentence: "Northwind has 40 stores, not 99." },
    ];
    expect(buildSampleAnswer(sentences, turn, profile)).toBe(
      "I fixed the slow queries. Northwind has 40 stores, not [number].",
    );
  });

  it.each([
    ["a real fact", "Built a REST API", "I built a REST API in Node.js."],
    [
      "a blank and words from the question",
      "",
      "The main challenges I had to face during that were [problem].",
    ],
    ["a blank to fill in", "", "The hardest part was [a problem you solved]."],
  ])("keeps a sentence with %s", (_, basis, sentence) => {
    expect(build(basis, sentence)).toBe(sentence);
  });

  it.each([
    ["no basis", "", "I started coding in high school."],
    ["an invented basis", "coding since high school", "I started coding in high school."],
    ["a one-word basis", "API", "I designed the whole platform."],
    [
      "an unknown tool",
      "Built a REST API",
      "I built a REST API and documented it in Swagger.",
    ],
    [
      "a real fact with an invented story",
      "Built a REST API",
      "I built a REST API and agreed every contract with designers during weekly planning.",
    ],
    [
      "a claim next to a blank",
      "",
      "Customers everywhere loved our platform and revenue increased by [amount].",
    ],
    ["an unknown tool next to a blank", "", "I used MySQL to get [your result]."],
  ])("removes a sentence with %s", (_, basis, sentence) => {
    expect(build(basis, sentence)).toBe("");
  });
});

it("calculates scores out of 100 with fixed weights", () => {
  expect(calculateScores([{ scores: scores(10) }]).overall).toBe(100);
  const result = calculateScores([
    { scores: { ...scores(0), relevance: 10, depth: 10 } },
    { scores: scores(0) },
  ]);
  expect(result).toMatchObject({ overall: 25, skills: { relevance: 50, grammar: 0 } });
});

describe("follow-up questions", () => {
  it("are dropped when they only repeat the question", () => {
    const question =
      "What challenges did you face when optimizing the monthly report queries, and how did you decide which indexes to add?";
    expect(
      repeatsQuestion(
        question,
        "What specific challenges did you encounter optimizing the monthly report queries, and how did you choose the indexes?",
      ),
    ).toBe(true);
    expect(
      repeatsQuestion(
        question,
        "Which query was slowest, and how did you measure the improvement?",
      ),
    ).toBe(false);
    expect(
      repeatsQuestion(
        "Tell me about the REST API you built for 40 stores—how did you design its architecture and ensure it scales under load?",
        "Can you describe the overall architecture of the REST API and how you handled scaling for the 40 stores?",
      ),
    ).toBe(true);
    expect(
      repeatsQuestion(
        "Can you walk me through your role at Northwind Traders and what you enjoy most about building the REST API for the 40 stores?",
        "Can you describe your specific responsibilities on the REST API and what aspects you enjoyed most?",
      ),
    ).toBe(true);
    // Real follow-ups from the same runs.
    expect(
      repeatsQuestion(
        "Can you walk me through your role at Northwind Traders and what a typical day looks like for you?",
        "Which specific query did you check for the monthly report?",
      ),
    ).toBe(false);
    expect(
      repeatsQuestion(
        "Can you walk me through your role at Northwind Traders and what you enjoy most about building the REST API for the 40 stores?",
        "What specific changes did you make to the query to reduce the report generation time?",
      ),
    ).toBe(false);
  });
});

describe("corrections from the AI", () => {
  it("get their kind from the code, not the AI", () => {
    const corrections = checkCorrections(
      [
        {
          original: "I has written",
          corrected: "I have written",
          reason: "",
          type: "agreement",
        },
        {
          original: "Hello how are you",
          corrected: "Hello, how are you",
          reason: "",
          type: "other",
        },
      ],
      "I has written it. Hello how are you",
      "text",
    );
    expect(corrections.map(({ kind }) => kind)).toEqual(["grammar", "punctuation"]);
  });
});

describe("corrections of spoken answers", () => {
  it("do not finish a sentence the recording cut off, or give instructions", () => {
    const answer = "The report was slow. You know, I checked the query for";
    const corrections = checkCorrections(
      [
        {
          original: "I checked the query for",
          corrected: "I checked the query for errors",
          reason: "",
          type: "other",
        },
        {
          original: "You know, I checked the query for",
          corrected: "You know, I checked the query for ... (complete the object)",
          reason: "",
          type: "other",
        },
      ],
      answer,
      "voice",
    );
    expect(corrections).toEqual([]);
  });
});

describe("the past continuous", () => {
  it("is never corrected into the simple past", () => {
    expect(dropsPastContinuous("was taking nine seconds", "took nine seconds")).toBe(
      true,
    );
    expect(dropsPastContinuous("we were still working", "we worked")).toBe(true);
    expect(dropsPastContinuous("they was waiting", "they were waiting")).toBe(false);
    expect(dropsPastContinuous("I have met", "I met")).toBe(false);
  });
});

describe("a sentence cut off by the recording", () => {
  it("is not completed in the summary either", () => {
    expect(
      checkCorrections(
        [
          {
            original: "I choose.",
            corrected: "I choose the report format.",
            reason: "",
            type: "other",
          },
        ],
        "Umm, the report was taking nine seconds. You know, I choose.",
        "voice",
      ),
    ).toEqual([]);
  });
});
