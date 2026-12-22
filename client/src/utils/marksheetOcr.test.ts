import { describe, expect, it } from 'vitest';
import { getSemesterSubjects, initialCurriculum } from '../data/curriculum';
import { extractObtainedMarkFromText, parseMarksheetText } from './marksheetOcr';

describe('marksheetOcr parser & matching engine', () => {
  it('extracts Semester 1 marks accurately with CIA+ESE+Total triplets and disambiguates Lab vs Theory', () => {
    const raw = `
      KPR COLLEGE OF ARTS SCIENCE AND RESEARCH
      STATEMENT OF MARKS - SEMESTER I
      24UCD101  Programming in C                    4   25  75  100   18  50  68   6.80  P
      24UCD102  Data Structures                     4   25  75  100   22  66  88   8.80  P
      24UCD103P Programming Lab - C                 4   40  60  100   40  60  100  10.0  P
      24UCD104A Introduction to Linear Algebra      4   25  75  100   20  60  80   8.00  P
      24U1T01   Language - I                        4   25  75  100   21  65  86   8.60  P
    `;

    const sem1Subjects = getSemesterSubjects(1, initialCurriculum);
    const result = parseMarksheetText(raw, 1, sem1Subjects);

    expect(result.matchedCount).toBe(4);
    expect(result.totalEligibleSubjects).toBe(4);

    const byId = Object.fromEntries(result.matches.map((m) => [m.subjectId, m.extractedMark]));
    expect(byId.CSDA101).toBe(68);
    expect(byId.CSDA102).toBe(88);
    expect(byId.CSDA103P).toBe(100);
    expect(byId.CSDA104A).toBe(80);
  });

  it('disambiguates C++ theory vs C++ lab and handles 50-mark subjects cleanly', () => {
    const raw = `
      SEMESTER II MARKS STATEMENT
      CSDA201  Programming in C++       Cr: 4   Max: 100   Marks: 91   P
      CSDA202P Programming Lab - C++    Cr: 2   Max: 50    Marks: 50   P
      CSDA203P Internet Basics Lab      Cr: 2   50    48   P
      CSDA204A Discrete Mathematics     Cr: 4   100   87   P
    `;

    const sem2Subjects = getSemesterSubjects(2, initialCurriculum);
    const result = parseMarksheetText(raw, 2, sem2Subjects);

    expect(result.matchedCount).toBe(4);
    const byId = Object.fromEntries(result.matches.map((m) => [m.subjectId, m.extractedMark]));
    expect(byId.CSDA201).toBe(91);
    expect(byId.CSDA202P).toBe(50);
    expect(byId.CSDA203P).toBe(48);
    expect(byId.CSDA204A).toBe(87);
  });

  it('tolerates minor OCR character typos and handles 50/75/100 mixed Semester 3 subjects', () => {
    const raw = `
      CSDA301  JAVA Prograrnming               4   100   84   8.4   P
      CSDA302  Database Management Systems     4   100   92   9.2   P
      CSDA303P JAVA Prograrnming Lab           2    50   49   9.8   P
      CSDA304A Data Communicatians and Netwarks 2   50   43   8.6   P
      CSDA305S Data Visualizatian              3    75   66   8.8   P
    `;

    const sem3Subjects = getSemesterSubjects(3, initialCurriculum);
    const result = parseMarksheetText(raw, 3, sem3Subjects);

    expect(result.matchedCount).toBe(5);
    const byId = Object.fromEntries(result.matches.map((m) => [m.subjectId, m.extractedMark]));
    expect(byId.CSDA301).toBe(84);
    expect(byId.CSDA302).toBe(92);
    expect(byId.CSDA303P).toBe(49);
    expect(byId.CSDA304A).toBe(43);
    expect(byId.CSDA305S).toBe(66);
  });

  it('supports wrapped next-line marks and Semester 4 Phase I / Deep Learning subjects', () => {
    const raw = `
      Python Programming
      100   98   P
      Data Warehousing and Data Mining
      100   85   P
      Python Programming Lab                 50   50   P
      Deep Learning                          50   49   P
      Capstone Project Work Phase I          50   50   P
    `;

    const sem4Subjects = getSemesterSubjects(4, initialCurriculum);
    const result = parseMarksheetText(raw, 4, sem4Subjects);

    expect(result.matchedCount).toBe(5);
    const byId = Object.fromEntries(result.matches.map((m) => [m.subjectId, m.extractedMark]));
    expect(byId.CSDA401).toBe(98);
    expect(byId.CSDA402).toBe(85);
    expect(byId.CSDA403P).toBe(50);
    expect(byId.CSDA404A).toBe(49);
    expect(byId.CSDA405S).toBe(50);
  });

  it('ignores course codes and out-of-bounds numbers when extracting single row marks', () => {
    expect(extractObtainedMarkFromText('24UCD503P R Programming Lab 4 75 69', 75, 4)).toBe(69);
    expect(extractObtainedMarkFromText('CSDA604S Machine Learning 2 50 47 Total Summary 325', 50, 2)).toBe(47);
  });
});
