import type { SourceChoice } from "../cuny/types";
import { getDirectory } from "../cuny/service";
import { getIncomingRules, getTransferColleges, getTransferCourses, getTransferSubjects } from "../cuny/transfer-service";
import { validInput } from "./location";
import { compactCode, type FinderDirectory, type FinderInput, type FinderResponse, type Mapping } from "./types";

export class InvalidFinderInput extends Error {}

export async function getFinderDirectory(): Promise<FinderDirectory> {
  const { colleges, terms } = await getDirectory();
  return { colleges, terms };
}

function subjectForQuery(query: string, subjects: SourceChoice[]) {
  const upper = query.toUpperCase();
  return subjects.filter(({ id, name }) => {
    if (upper === name.toUpperCase()) return true;
    if (!upper.startsWith(id.toUpperCase())) return false;
    const suffix = upper.slice(id.length);
    return !suffix || /^[\s\d]/.test(suffix);
  }).sort((a, b) => b.id.length - a.id.length)[0];
}

export async function findHomeCourse(input: FinderInput): Promise<FinderResponse> {
  if (!validInput(input)) throw new InvalidFinderInput("Enter a home college, course and semester.");
  const [colleges, directory] = await Promise.all([getTransferColleges(), getDirectory()]);
  const college = colleges.find((item) => item.id === input.college);
  const term = directory.terms.find((item) => item.id === input.term);
  if (!term) throw new InvalidFinderInput("Choose a semester currently listed in CUNY Global Search.");
  if (!college) throw new InvalidFinderInput("Transfer Explorer does not list incoming course rules for that home college.");

  const query = input.q.normalize("NFKC").trim().replace(/\s+/g, " ");
  const subjects = await getTransferSubjects(college.id);
  const subject = input.subject
    ? subjects.find((item) => item.id === input.subject)
    : subjectForQuery(query, subjects);
  if (!subject) {
    const prefix = query.match(/^[a-z&]+/i)?.[0].toUpperCase();
    const similar = subjects.filter(({ id, name }) =>
      (prefix && id.startsWith(prefix)) || name.toLowerCase().includes(query.toLowerCase()));
    return {
      kind: "subjects",
      subjects: [...similar, ...subjects.filter((item) => !similar.includes(item))],
      message: "Choose the home subject to search its official course codes and titles.",
    };
  }
  const courses = await getTransferCourses(college.id, subject.id);
  const exact = courses.filter((item) => compactCode(item.code) === compactCode(query));
  const chosen = input.course ? exact.find((item) => item.id === input.course) : exact.length === 1 ? exact[0] : undefined;
  if (!chosen) {
    const subjectOnly = [subject.id, subject.name].some((name) => name.toLowerCase() === query.toLowerCase());
    const words = query.toLowerCase().split(" ").filter((word) => word !== subject.id.toLowerCase());
    const catalogNumber = input.subject && query.match(/^[a-z& .-]*(\d[\w.-]*)$/i)?.[1];
    const matches = courses.filter((item) => subjectOnly
      || compactCode(item.code).includes(compactCode(query))
      || (catalogNumber && compactCode(item.code) === compactCode(subject.id + catalogNumber))
      || (words.length && words.every((word) => item.title.toLowerCase().includes(word))));
    const choices = exact.length ? exact : matches.length ? matches : courses;
    const limit = 40;
    const message = matches.length
      ? "Choose the home course whose transfer rules you want to check."
      : `No exact match in ${subject.name}. Choose a listed course or refine your search.`;
    return {
      kind: "courses", subject, courses: choices.slice(0, limit),
      message: choices.length > limit ? `${message} Showing ${limit} of ${choices.length} courses.` : message,
    };
  }

  const evidence = await getIncomingRules(college.id, subject.id, chosen.id);
  const mappings: Mapping[] = [];
  evidence.rules.forEach((rule, group) => {
    if (!rule.home.every((home) => home.collegeId === college.id)
      || !rule.home.some((home) => home.courseCodes.some((code) => compactCode(code) === compactCode(chosen.code)))) return;
    rule.hosts.forEach((host, index) => {
      if (host.collegeId === college.id) return;
      mappings.push({
        id: `${group}-${index}`, home: rule.home, host,
        listed: directory.colleges.some((item) => item.id === host.collegeId),
      });
    });
  });
  return { kind: "mapped", course: chosen, college, term, mappings, sourceUrl: evidence.sourceUrl, checkedAt: evidence.checkedAt };
}
