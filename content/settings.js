/* ============================================================
   QEC Auto-Filler — Shared Settings Logic
   ============================================================
   The popup and the content script both use this file: form
   layouts, ready-made comments and exception matching.
   ============================================================ */

const QecSettings = (() => {
  const MAX_COMMENT_CHARS = 100;
  const QEC_URL = 'https://portals.au.edu.pk/QEC/';

  // The question texts are fallbacks. The extension reads the live text from each form.
  const FORMS = {
    p1: {
      label: 'Course Evaluation',
      page: 'p1.aspx',
      boxes: ['q9', 'q10', 'q11'],
      questions: [
        'The syllabus clearly stated learning objectives, content, and grading criteria.',
        'The course content was well-organized, relevant, and up-to-date.',
        'The teaching methods helped me understand and apply key concepts.',
        'The pace and level of difficulty were appropriate for the course.',
        'Assessments (quizzes, assignments, exams) fairly reflected course content.',
        'Feedback on my work was timely and constructive.',
        'Learning resources (LMS, labs, books, online tools) were adequate and accessible.',
        'Overall, I am satisfied with the quality of this course and my learning outcomes.'
      ]
    },
    p10: {
      label: 'Teacher Evaluation',
      page: 'p10.aspx',
      boxes: ['q14', 'q15', 'q16'],
      questions: [
        'The instructor explained concepts clearly and in an organized manner.',
        'Teaching methods encouraged participation and critical thinking',
        'Teaching methods involve industry-academia linkages (real-world links/problems)',
        'The instructor communicated lecture content clearly and explained key concepts in a way that were easy to understand.',
        "The instructor was approachable and receptive to students' questions and concerns.",
        'The instructor consistently arrived on time and adhered to the scheduled class timings.',
        'The instructor demonstrated professional and ethical conduct in interactions with students.',
        'The instructor provided timely, constructive feedback and was available for help.',
        'The instructor demonstrated strong subject knowledge and used resources effectively.',
        'The instructor adapted to student needs (e.g., diverse levels, online/hybrid).',
        'Assignments/projects were meaningful and supported my academic growth.',
        'The instructor assessed my performance fairly and applied the stated assessment criteria consistently.',
        "Overall, I am satisfied with the instructor's teaching and support."
      ]
    },
    p10a: {
      label: 'Online Learning',
      page: 'p10a_learning_online_form.aspx',
      boxes: ['online'],
      questions: [
        'The instructor uploaded course material and contents in advance, posted in the right place and linked supplementary materials.',
        'The instructor chooses the best format to deliver online lectures i.e. via presentations or board writing.',
        'The instructor presents the online lecture and material in a manner that allows the student to attain objectives and outcomes.',
        'The instructor provides multiple opportunities to all students to develop and improve their knowledge, skills and competencies throughout the course.',
        'The Instructor is fair in assessments and examination.',
        'Recorded Video lectures were audible and material presented was shown clearly.',
        'The instructor uses the Google classroom, Zoom, MS team and Google Meet for online learning system appropriately.',
        'Instructor uses Google Classroom, MS team or Google Meet for assessment and evaluation',
        'The instructor plan and take classes as per schedule.',
        'The instructor was available online for question answer sessions in each class.',
        'The instructor set up an adequate work environment and encourage student discussions and interactive sessions.',
        'The instructor innovate and stimulate discussions.',
        'The instructor treats all the students politely and with respect.',
        'The Instructor communicates regularly and covers the student teacher gap in online classes.',
        'The instructor provides timely and quality feedback to students based on their performance.'
      ]
    }
  };

  // The first preset of each box is the default. The portal requires every box.
  const COMMENT_BOXES = {
    q9: {
      label: 'What worked best',
      presets: [
        'Clear lectures and well-organized material made the course easy to follow.',
        'Clear explanations, steady pacing and a calm classroom kept us engaged from start to finish.',
        'A very nice experience the whole semester.',
        'The teachers keep discipline and make sure every student understands what is taught in class.',
        'Good teachers, and all the staff is good.',
        'The assignments helped me apply what we learned.',
        'Good examples in class made the key concepts easy to understand.',
        'The course outline and grading criteria were clear from the start.',
        'A good balance of theory and practice.'
      ]
    },
    q10: {
      label: 'What to improve',
      presets: [
        'More practical examples and hands-on work would help.',
        'A little more practice before quizzes and exams would help.',
        'Quicker feedback on assignments would help us improve.',
        'More online resources and sample questions would be useful.',
        'A slightly slower pace on difficult topics would help.'
      ]
    },
    q11: {
      label: 'Same teacher next semester?',
      presets: [
        'Yes, I would like to study with the same teacher again.',
        'Yes, their teaching made this course easier for me.',
        'Yes, definitely.',
        'Maybe, it depends on the course.',
        'No, I would prefer a different teacher.'
      ]
    },
    q14: {
      label: "Teacher's strengths",
      presets: [
        'Explains concepts clearly and makes difficult topics easy to understand.',
        'Very well prepared, and every lecture is organized and easy to follow.',
        'Friendly and approachable. Answers our questions with patience.',
        'Strong subject knowledge, with good real-life examples in class.',
        'Encourages us to participate and treats every student fairly.'
      ]
    },
    q15: {
      label: 'One thing to improve',
      presets: [
        'More real-life and industry examples would help us connect the theory.',
        'A little more practice on difficult topics would be helpful.',
        'A slightly slower pace on hard topics would help everyone keep up.',
        'More class discussion and activities would make lectures even better.',
        'Quicker feedback on quizzes and assignments would help us improve.'
      ]
    },
    q16: {
      label: 'Another course with them?',
      presets: [
        'Yes, definitely. Their teaching made the subject easy to understand.',
        'Yes, I would like to study with this instructor again.',
        'Yes, I learned a lot and enjoyed the classes.',
        'Maybe, depending on the course.',
        'No, I would prefer a different teaching style.'
      ]
    },
    online: {
      label: 'About the teacher',
      presets: [
        'Online classes were well managed and the lectures were clear.',
        'Material was uploaded on time and was easy to follow.',
        'The instructor was available for questions and replied helpfully.',
        'Sessions were interactive and we could take part comfortably.',
        'A good online experience. More recorded examples would help.'
      ]
    }
  };

  // Only pace deliberate pauses. Portal readiness and network timeouts are independent.
  function paceFor(speed) {
    if (speed === 'slow') return { question: 250, select: 1200, submit: 1800, next: 2000 };
    if (speed === 'fast') return { question: 0, select: 150, submit: 300, next: 450 };
    return { question: 75, select: 650, submit: 800, next: 1500 };
  }

  function formOf(url) {
    const page = url.split(/[?#]/)[0].toLowerCase().split('/').pop();
    if (page === 'p1.aspx') {
      return 'p1';
    }
    if (page === 'p10.aspx') {
      return 'p10';
    }
    return page.startsWith('p10a') ? 'p10a' : '';
  }

  // The first dropdown of a form lists what the student still has to evaluate.
  function dropdowns(page) {
    return Array.from(page.querySelectorAll('select')).filter(select => !select.id.toLowerCase().includes('theme'));
  }

  function isEntry(option) {
    return !!(option && !option.disabled && option.text.trim()
      && !/^(?:[-–—*\s]*(?:please\s+)?(?:select|choose)\b|[-–—\s]+$)/i.test(option.text));
  }

  async function fetchOptions(form) {
    if (!FORMS[form]) return;
    const response = await fetch(QEC_URL + FORMS[form].page, {
      credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    if (!response.ok || formOf(response.url) !== form) return;
    const html = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (!html.querySelector('input[type=password]')) return readOptions(html, form);
  }

  function readOptions(page, form) {
    const lists = dropdowns(page);
    const pattern = form === 'p10' ? /teacher|faculty|instructor/i : /course|subject/i;
    const list = lists.find(select => pattern.test(select.id + ' ' + select.name)) || lists[0];
    if (!list) return undefined;
    return Array.from(list.options).filter(isEntry).map(option => ({
      text: option.text, value: option.value
    }));
  }

  // The portal writes "F-26-Operating Systems-570" for the course Operating Systems.
  function shortName(name) {
    return name.replace(/^[A-Z]+-\d+-(.+)-\d+$/, '$1');
  }

  // Converts an exception that version 1.0 saved. A current exception passes through.
  function normalizeException(saved) {
    if (saved.overrideAnswer === undefined) {
      return saved;
    }
    const isQuestionRule = saved.matchType === 'question_text';
    const number = isQuestionRule
      ? saved.matchValue.trim().toLowerCase().match(/^(?:question\s*)?(\d+)$/)?.[1]
      : saved.questionNumber;
    const entry = {
      id: saved.id,
      matchType: isQuestionRule ? 'all' : saved.matchType,
      matchValue: isQuestionRule ? '' : saved.matchValue,
      answer: number ? '' : saved.overrideAnswer,
      questions: number ? { '*': { [Number(number)]: saved.overrideAnswer } } : {},
      comments: saved.overrideComment ? { all: saved.overrideComment } : {}
    };
    if (isQuestionRule && !number) {
      entry.questionText = saved.matchValue;
    }
    return entry;
  }

  // Teacher and course exceptions beat "every form" ones. The last saved one wins.
  function matchingExceptions(exceptions, names) {
    const matched = exceptions.map(normalizeException).reverse().filter((entry) => {
      if (entry.matchType === 'all') {
        return true;
      }
      // A student picked this one from the list of one form. Older ones have a typed name.
      if (entry.form) {
        if (entry.form !== names.form) return false;
        if (entry.manual) {
          const wanted = entry.matchValue.trim().toLowerCase();
          return !!wanted && names.chosen.some(text => shortName(text).toLowerCase() === wanted
            || text.trim().toLowerCase() === wanted);
        }
        return (!entry.courseValue || names.primaryValue === entry.courseValue)
          && names.chosen.includes(entry.matchValue);
      }
      const wanted = (entry.matchValue || '').trim().toLowerCase();
      const name = { teacher: names.teacher, subject: names.subject }[entry.matchType]
        ?? `${names.teacher} ${names.subject}`;
      return wanted !== '' && name.toLowerCase().includes(wanted);
    });
    return matched.sort((a, b) => (a.matchType === 'all') - (b.matchType === 'all'));
  }

  function resolveAnswer(settings, names, form, index, questionText) {
    const number = index + 1;
    for (const entry of matchingExceptions(settings.exceptions, names)) {
      if (entry.questionText && !questionText.toLowerCase().includes(entry.questionText.trim().toLowerCase())) {
        continue;
      }
      const answer = entry.questions?.[form]?.[number] || entry.questions?.['*']?.[number] || entry.answer;
      if (answer) {
        return answer;
      }
    }
    return settings.questions?.[form]?.[number] || settings.globalDefault || 'A';
  }

  // Returns undefined when no exception sets this box.
  function exceptionComment(settings, names, box) {
    for (const entry of matchingExceptions(settings.exceptions, names)) {
      const comment = entry.comments?.[box] || entry.comments?.all;
      if (comment) {
        return comment;
      }
    }
    return undefined;
  }

  function defaultComment(settings, box) {
    // A comment that version 1.0 saved stays in use.
    return settings.comments?.[box]
      || settings.globalDefaultComment?.slice(0, MAX_COMMENT_CHARS)
      || COMMENT_BOXES[box].presets[0];
  }

  function resolveComment(settings, names, box) {
    return exceptionComment(settings, names, box) ?? defaultComment(settings, box);
  }

  return {
    MAX_COMMENT_CHARS,
    QEC_URL,
    FORMS,
    COMMENT_BOXES,
    formOf,
    paceFor,
    dropdowns,
    isEntry,
    readOptions,
    fetchOptions,
    shortName,
    normalizeException,
    matchingExceptions,
    resolveAnswer,
    exceptionComment,
    defaultComment,
    resolveComment
  };
})();

if (typeof module !== 'undefined') {
  module.exports = QecSettings;
}
