import { jsPDF } from 'jspdf';
import { formatFirestoreDate } from '../services/firestoreService';
import type { Interview, InterviewResponse } from '../types/interview';

export function exportInterviewReportPdf(
  interview: Interview,
  responses: InterviewResponse[],
  candidateName: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text: string, size = 13) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += size + 8;
  };

  const addWrappedText = (text: string, size = 10, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(size + 5);
      doc.text(line, margin, y);
      y += size + 4;
    }
    y += 4;
  };

  const addBulletList = (title: string, items: string[]) => {
    if (!items || items.length === 0) return;
    addHeading(title, 11);
    for (const item of items) {
      addWrappedText(`• ${item}`, 10);
    }
    y += 4;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(67, 56, 202);
  doc.text('InterviewGenius AI — Interview Report', margin, y);
  y += 24;

  addWrappedText(
    `Candidate: ${candidateName}   |   Role: ${interview.jobRole}   |   Date: ${formatFirestoreDate(interview.startedAt)}`,
    10,
    [71, 85, 105]
  );
  addWrappedText(
    `Format: ${interview.interviewType.toUpperCase()}   |   Level: ${interview.experienceLevel}   |   Difficulty: ${interview.difficulty}   |   Answered: ${interview.completedQuestions}/${interview.questionCount}`,
    10,
    [71, 85, 105]
  );

  y += 6;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  // Scores Summary
  addHeading('Performance Scores', 13);
  addWrappedText(
    `Overall Score: ${interview.overallScore}/100   |   Technical Knowledge: ${interview.technicalScore}/100   |   Communication: ${interview.communicationScore}/100   |   Relevance: ${interview.relevanceScore}/100`,
    10.5,
    [15, 23, 42]
  );

  if (interview.report) {
    addHeading('Executive Summary', 13);
    addWrappedText(interview.report.summary, 10);
    addBulletList('Strongest Answers', interview.report.strongestAnswers);
    addBulletList('Weakest Answers', interview.report.weakestAnswers);
    addBulletList('Areas Requiring Improvement', interview.report.improvementAreas);
    addBulletList('Personalized Recommendations', interview.report.recommendations);
    addBulletList('Suggested Study Topics', interview.report.studyTopics);
  }

  // Question-by-Question Review
  if (responses.length > 0) {
    y += 8;
    addHeading('Question-by-Question Review', 14);
    for (const r of responses) {
      ensureSpace(60);
      addHeading(
        `Q${r.questionNumber} [${r.questionCategory}] — Score: ${r.score}/100`,
        11
      );
      addWrappedText(`Question: ${r.question}`, 10, [15, 23, 42]);
      addWrappedText(`Your Answer (${r.inputMode}): ${r.answer}`, 10);
      addBulletList('Strengths', r.strengths);
      addBulletList('Improvements', r.improvements);
      addBulletList('Missing Points', r.missingPoints);
      addWrappedText(`Suggested Model Answer: ${r.suggestedAnswer}`, 9.5, [30, 41, 59]);
      addWrappedText(`Practical Advice: ${r.practicalAdvice}`, 9.5, [71, 85, 105]);
      y += 6;
    }
  }

  const safeRole = interview.jobRole.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`interviewgenius-${safeRole}-${interview.interviewId.slice(0, 12)}.pdf`);
}
