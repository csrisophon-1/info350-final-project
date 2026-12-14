/* ============================================================
   PERSONAL DASHBOARD - app.js (Project 2)

   Builds on Project 1. What's new:
   1. Profile edits go through a closure (createProfileManager) that
      keeps a private draft copy and a private saved copy.
   2. Validation rules are small reusable functions, combined by
      another closure (createValidator).
   3. A task tracker stores an array of task objects and uses filter,
      sort, map, reduce, find, and some to work with them.
   4. All data is converted to JSON and saved to localStorage, which
      stands in for a real server, then parsed back on page load.

   The whole file is wrapped in an IIFE (a function that runs right
   away). Every variable lives inside that function's scope, so the
   dashboard adds nothing to the global window object.
   ============================================================ */

(function () {
  "use strict";

  /* ---------- Step 1: constants ---------- */

  // Key used for the saved JSON in localStorage
  const STORAGE_KEY = "personal-dashboard-v2";

  // Starting values for a blank profile. These keys are the
  // "shape" of a profile everywhere else in the file.
  const DEFAULT_PROFILE = {
    name: "",
    email: "",
    role: "",
    website: "",
    bio: "",
    color: "#2f6f6b"
  };

  // Text shown on the card while a field is empty
  const PLACEHOLDER = {
    name: "Your name",
    role: "Add your details to get started",
    email: "Not set",
    website: "Not set",
    bio: "A short bio will show up here.",
    initials: "?"
  };

  // Allowed task values. Also used to clean up imported JSON.
  const CATEGORIES = ["school", "work", "personal"];
  const PRIORITIES = ["high", "medium", "low"];

  // Higher number means more urgent. Used when sorting by priority.
  const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };

  // Character limits shared by the validators and the bio counter
  const LIMITS = { name: 50, role: 40, bio: 160, taskTitle: 80 };


  /* ---------- Step 2: grab the elements we need ---------- */

  // Profile form. Each field keeps its input and error message together,
  // keyed by the same names as DEFAULT_PROFILE, so loops can handle all
  // of them at once.
  const profileForm = document.getElementById("profile-form");
  const profileFields = {
    name:    { input: document.getElementById("name-input"),    error: document.getElementById("name-error") },
    email:   { input: document.getElementById("email-input"),   error: document.getElementById("email-error") },
    role:    { input: document.getElementById("role-input"),    error: document.getElementById("role-error") },
    website: { input: document.getElementById("website-input"), error: document.getElementById("website-error") },
    bio:     { input: document.getElementById("bio-input"),     error: document.getElementById("bio-error") },
    color:   { input: document.getElementById("color-input"),   error: null }
  };
  const bioCounter = document.getElementById("bio-counter");
  const colorValue = document.getElementById("color-value");
  const formStatus = document.getElementById("form-status");
  const revertButton = document.getElementById("revert-button");
  const clearButton = document.getElementById("clear-button");

  // Profile card
  const cardEls = {
    root:    document.getElementById("profile-card"),
    avatar:  document.getElementById("card-avatar"),
    name:    document.getElementById("card-name"),
    role:    document.getElementById("card-role"),
    badge:   document.getElementById("card-badge"),
    bio:     document.getElementById("card-bio"),
    email:   document.getElementById("card-email"),
    website: document.getElementById("card-website"),
    color:   document.getElementById("card-color"),
    tasks:   document.getElementById("card-tasks"),
    saved:   document.getElementById("card-saved")
  };

  // Task tracker
  const taskForm = document.getElementById("task-form");
  const taskTitle = document.getElementById("task-title");
  const taskTitleError = document.getElementById("task-title-error");
  const taskCategory = document.getElementById("task-category");
  const taskPriority = document.getElementById("task-priority");
  const taskDue = document.getElementById("task-due");
  const taskDueError = document.getElementById("task-due-error");
  const taskSearch = document.getElementById("task-search");
  const statusButtons = document.querySelectorAll("[data-status]");
  const filterCategory = document.getElementById("filter-category");
  const sortSelect = document.getElementById("sort-tasks");
  const taskList = document.getElementById("task-list");
  const taskEmpty = document.getElementById("task-empty");
  const taskCount = document.getElementById("task-count");
  const taskAnnouncer = document.getElementById("task-announcer");
  const clearDoneButton = document.getElementById("clear-done");

  // Task stats
  const statOpen = document.getElementById("stat-open");
  const statDone = document.getElementById("stat-done");
  const statHigh = document.getElementById("stat-high");
  const statOverdue = document.getElementById("stat-overdue");
  const statOverdueTile = document.getElementById("stat-overdue-tile");
  const progressBar = document.getElementById("progress");
  const progressFill = document.getElementById("progress-fill");
  const progressLabel = document.getElementById("progress-label");

  // JSON panel
  const jsonOutput = document.getElementById("json-output");
  const jsonMeta = document.getElementById("json-meta");
  const jsonInput = document.getElementById("json-input");
  const jsonError = document.getElementById("json-error");
  const jsonStatus = document.getElementById("json-status");
  const copyJsonButton = document.getElementById("copy-json");
  const downloadJsonButton = document.getElementById("download-json");
  const editJsonButton = document.getElementById("edit-json");
  const importJsonButton = document.getElementById("import-json");
  const sampleJsonButton = document.getElementById("sample-json");
  const resetAllButton = document.getElementById("reset-all");

  // Theme
  const themeToggle = document.getElementById("theme-toggle");


  /* ---------- Step 3: small helper functions ----------
     These are "pure" helpers: same input, same output, and they
     don't change anything outside themselves. */

  /**
   * Builds avatar initials from a full name.
   * "Chaiyalerk Srisophon" returns "CS", "Chai" returns "C".
   */
  function getInitials(fullName) {
    const parts = fullName.trim().split(" ").filter((part) => part.length > 0);

    if (parts.length === 0) {
      return PLACEHOLDER.initials;
    }

    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }

  /**
   * Basic email check: text, an @, more text, a dot, then more text.
   */
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }

  /**
   * Checks a web address. The built-in URL constructor throws an error
   * when the text isn't a real URL, so try/catch turns that error into
   * a simple true or false instead of crashing the page.
   */
  function isValidUrl(text) {
    try {
      const url = new URL(text);
      return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
    } catch (error) {
      return false;
    }
  }

  /**
   * Shows or hides the error message under one field and keeps the
   * aria-invalid attribute in sync for screen readers.
   */
  function setFieldError(input, errorElement, message) {
    const hasError = message !== "";
    errorElement.textContent = message;
    input.classList.toggle("is-invalid", hasError);
    input.setAttribute("aria-invalid", hasError ? "true" : "false");
  }

  /**
   * Writes a message into a status line and colors it as an error,
   * a success, or plain text.
   */
  function setStatus(element, message, tone) {
    element.textContent = message;
    element.classList.toggle("is-error", tone === "error");
    element.classList.toggle("is-success", tone === "success");
  }

  /**
   * Formats a Date as YYYY-MM-DD in the user's local time zone.
   * (toISOString() uses UTC, which can be a day off in the evening.)
   */
  function toISODate(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  /** Returns the date a number of days from today, as YYYY-MM-DD. */
  function addDays(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return toISODate(date);
  }

  /** True when an unfinished task has a due date before today. */
  function isOverdue(task) {
    return !task.done && task.due !== "" && task.due < todayISO();
  }

  /** Turns "2026-10-09" into a friendly label like "Due Oct 9". */
  function formatDue(task) {
    if (task.due === "") {
      return "No due date";
    }

    const parts = task.due.split("-").map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    const label = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

    if (task.due === todayISO()) {
      return "Due today";
    }
    return isOverdue(task) ? "Overdue, " + label : "Due " + label;
  }

  /** Short readable timestamp, like "Oct 5, 8:14 PM". */
  function formatTimestamp(iso) {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function capitalize(word) {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }

  /**
   * Picks dark or white text for a background color so the avatar
   * initials stay readable even when someone picks a light color.
   * Uses the WCAG relative luminance formula.
   */
  function getReadableTextColor(hex) {
    const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
    const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    return luminance > 0.179 ? "#16202e" : "#ffffff";
  }


  /* ---------- Step 4: closures ----------
     Each "create" function below sets up private variables, then
     returns inner functions that can still reach those variables.
     Code outside can only change the data through the returned
     functions, which is the point of using a closure. */

  /**
   * Makes unique IDs. The count variable is private to each generator
   * and remembers its value between calls.
   */
  function createIdGenerator(prefix) {
    let count = 0;

    return function nextId() {
      count += 1;
      return prefix + "-" + Date.now().toString(36) + "-" + count;
    };
  }

  /* Rule factories. Each one takes settings (a limit, a message) and
     returns a small function that remembers them. A rule returns ""
     when the value passes, or a friendly message when it fails. */

  function required(message) {
    return (value) => (value.trim() === "" ? message : "");
  }

  function minLength(limit, message) {
    return (value) => {
      const length = value.trim().length;
      return length > 0 && length < limit ? message : "";
    };
  }

  function maxLength(limit, message) {
    return (value) => (value.trim().length > limit ? message : "");
  }

  // Runs a custom test, but skips empty values so optional fields can stay blank
  function check(test, message) {
    return (value) => (value.trim() !== "" && !test(value.trim()) ? message : "");
  }

  /**
   * Combines a list of rules into one validator function.
   * map() runs every rule, then find() returns the first message
   * that isn't empty (or "" when everything passed).
   */
  function createValidator(rules) {
    return function validate(value) {
      return rules.map((rule) => rule(value)).find((message) => message !== "") || "";
    };
  }

  /**
   * Holds the profile. "draft" is what the form currently shows and
   * "saved" is the last version the user saved. Neither variable can be
   * reached from outside, only through the functions returned below.
   */
  function createProfileManager(defaults) {
    let saved = { ...defaults };
    let draft = { ...defaults };
    let savedAt = null;

    return {
      // Update one field of the draft (used on every keystroke)
      setField(field, value) {
        if (field in draft) {
          draft[field] = value.trim();
        }
      },

      // Return copies, so outside code can't edit the private objects
      getDraft() {
        return { ...draft };
      },

      getSaved() {
        return { ...saved };
      },

      getSavedAt() {
        return savedAt;
      },

      // some() stops at the first field that differs
      hasUnsavedChanges() {
        return Object.keys(draft).some((key) => draft[key] !== saved[key]);
      },

      save() {
        saved = { ...draft };
        savedAt = new Date().toISOString();
        return savedAt;
      },

      // Throw away edits and go back to the saved version
      revert() {
        draft = { ...saved };
      },

      // Blank the form but keep the saved copy, so Undo still works
      clearDraft() {
        draft = { ...defaults };
      },

      // Load a profile that came from JSON
      load(data, when) {
        saved = { ...defaults, ...data };
        draft = { ...saved };
        savedAt = when;
      },

      reset() {
        saved = { ...defaults };
        draft = { ...defaults };
        savedAt = null;
      }
    };
  }

  /**
   * Holds the task list as a private array of objects. Each task looks like:
   * { id, title, category, priority, due, done, createdAt }
   */
  function createTaskStore(nextId) {
    let tasks = [];

    // Compare functions for sort(). A negative result puts a first.
    const sorters = {
      // Tasks without a date go to the bottom
      due: (a, b) => {
        if (a.due === b.due) return 0;
        if (a.due === "") return 1;
        if (b.due === "") return -1;
        return a.due < b.due ? -1 : 1;
      },
      priority: (a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority],
      newest: (a, b) => (a.createdAt < b.createdAt ? 1 : -1),
      title: (a, b) => a.title.localeCompare(b.title)
    };

    return {
      add(details) {
        const task = {
          id: nextId(),
          title: details.title,
          category: details.category,
          priority: details.priority,
          due: details.due,
          done: false,
          createdAt: new Date().toISOString()
        };
        tasks.push(task);
        return { ...task };
      },

      // map() builds a new array with one task flipped
      toggle(id) {
        tasks = tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
      },

      // find() grabs the task first so we can say which one was removed,
      // then filter() keeps everything except it
      remove(id) {
        const removed = tasks.find((task) => task.id === id);
        tasks = tasks.filter((task) => task.id !== id);
        return removed ? { ...removed } : null;
      },

      clearCompleted() {
        const before = tasks.length;
        tasks = tasks.filter((task) => !task.done);
        return before - tasks.length;
      },

      // some() answers "is there at least one task with this title?"
      hasTitle(title) {
        const target = title.trim().toLowerCase();
        return tasks.some((task) => task.title.toLowerCase() === target);
      },

      getAll() {
        return tasks.map((task) => ({ ...task }));
      },

      replaceAll(list) {
        tasks = list.map((task) => ({ ...task }));
      },

      /**
       * Returns the tasks to show, after filtering and sorting.
       * filter() returns a new array, so sort() never reorders the
       * private list itself. Open tasks always come before done ones.
       */
      getView(options) {
        const search = options.search.trim().toLowerCase();
        const compare = sorters[options.sort] || sorters.due;

        return tasks
          .filter((task) => options.status === "all" || (options.status === "done" ? task.done : !task.done))
          .filter((task) => options.category === "all" || task.category === options.category)
          .filter((task) => search === "" || task.title.toLowerCase().includes(search))
          .sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b))
          .map((task) => ({ ...task }));
      },

      /**
       * reduce() walks the list once and builds up a totals object.
       */
      getStats() {
        return tasks.reduce(
          (totals, task) => {
            totals.total += 1;
            if (task.done) {
              totals.done += 1;
            } else {
              totals.open += 1;
              if (task.priority === "high") totals.high += 1;
              if (isOverdue(task)) totals.overdue += 1;
            }
            return totals;
          },
          { total: 0, open: 0, done: 0, high: 0, overdue: 0 }
        );
      }
    };
  }

  /**
   * Simulated external storage. save() turns data into a JSON string and
   * load() parses it back into objects, the same round trip you'd do when
   * sending data to an API and reading the response. If the browser blocks
   * localStorage, it quietly falls back to a private in-memory copy.
   */
  function createStorage(key) {
    let memoryCopy = null;

    // Checked once: can this browser use localStorage right now?
    const canUseLocal = (function () {
      try {
        const probe = key + "-probe";
        window.localStorage.setItem(probe, "1");
        window.localStorage.removeItem(probe);
        return true;
      } catch (error) {
        return false;
      }
    })();

    return {
      save(data) {
        const json = JSON.stringify(data, null, 2);
        let persisted = false;

        if (canUseLocal) {
          try {
            window.localStorage.setItem(key, json);
            persisted = true;
          } catch (error) {
            console.warn("localStorage is full or blocked, keeping data in memory.", error);
          }
        }
        if (!persisted) {
          memoryCopy = json;
        }
        return { json: json, persisted: persisted };
      },

      load() {
        let text = memoryCopy;
        if (canUseLocal) {
          text = window.localStorage.getItem(key) || memoryCopy;
        }
        if (text === null) {
          return null;
        }

        try {
          return JSON.parse(text);
        } catch (error) {
          console.warn("Saved dashboard data wasn't valid JSON, starting fresh.", error);
          return null;
        }
      },

      clear() {
        memoryCopy = null;
        if (canUseLocal) {
          window.localStorage.removeItem(key);
        }
      }
    };
  }


  /* ---------- Step 5: set up the app's state ----------
     Everything here lives inside the IIFE, so none of it is global. */

  const nextTaskId = createIdGenerator("task");
  const storage = createStorage(STORAGE_KEY);
  const profile = createProfileManager(DEFAULT_PROFILE);
  const tasks = createTaskStore(nextTaskId);

  // Current search, filter, and sort choices for the task list
  const view = { status: "all", category: "all", sort: "due", search: "" };
  const settings = { theme: "light" };

  // Validators built from the reusable rules above
  const profileValidators = {
    name: createValidator([
      required("Add your name so the card has a title."),
      maxLength(LIMITS.name, "Keep your name under " + LIMITS.name + " characters.")
    ]),
    email: createValidator([
      required("Add an email so people can reach you."),
      check(isValidEmail, "That email looks off. Try a format like name@example.com.")
    ]),
    role: createValidator([
      maxLength(LIMITS.role, "Roles fit best under " + LIMITS.role + " characters.")
    ]),
    website: createValidator([
      check(isValidUrl, "Add the full link, starting with https:// (like https://linkedin.com/in/you).")
    ]),
    bio: createValidator([
      maxLength(LIMITS.bio, "Your bio is over " + LIMITS.bio + " characters. Try trimming it a bit.")
    ])
  };

  const taskTitleValidator = createValidator([
    required("Give the task a short name first."),
    minLength(3, "Make the task name at least 3 characters."),
    maxLength(LIMITS.taskTitle, "Keep task names under " + LIMITS.taskTitle + " characters."),
    check((title) => !tasks.hasTitle(title), "You already have a task with that name.")
  ]);

  const taskDueValidator = createValidator([
    check((due) => due >= todayISO(), "That date already passed. Pick today or a later day.")
  ]);


  /* ---------- Step 6: profile form and card ---------- */

  /** Copies profile values into the form inputs. */
  function fillProfileForm(values) {
    Object.keys(profileFields).forEach((key) => {
      profileFields[key].input.value = values[key];
    });
    updateBioCounter();
  }

  /** Removes every error message from the profile form. */
  function clearProfileErrors() {
    Object.keys(profileFields).forEach((key) => {
      const field = profileFields[key];
      if (field.error) {
        setFieldError(field.input, field.error, "");
      }
    });
  }

  /** Updates the "0 / 160" counter under the bio. */
  function updateBioCounter() {
    const length = profileFields.bio.input.value.trim().length;
    bioCounter.textContent = length + " / " + LIMITS.bio;
    bioCounter.classList.toggle("is-over", length > LIMITS.bio);
  }

  /**
   * Runs the validator for one field and shows the result.
   * Returns true when the field is valid.
   */
  function validateProfileField(field) {
    const validator = profileValidators[field];
    if (!validator) {
      return true;
    }

    const message = validator(profileFields[field].input.value);
    setFieldError(profileFields[field].input, profileFields[field].error, message);
    return message === "";
  }

  /** Redraws the profile card from the current draft (live preview). */
  function renderCard() {
    const draft = profile.getDraft();

    cardEls.name.textContent = draft.name || PLACEHOLDER.name;
    cardEls.avatar.textContent = getInitials(draft.name);
    cardEls.role.textContent = draft.role || PLACEHOLDER.role;
    cardEls.email.textContent = draft.email || PLACEHOLDER.email;

    cardEls.bio.textContent = draft.bio || PLACEHOLDER.bio;
    cardEls.bio.classList.toggle("is-placeholder", draft.bio === "");

    // Only turn the website into a real link once it's a valid URL
    if (isValidUrl(draft.website)) {
      const url = new URL(draft.website);
      const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
      cardEls.website.href = url.href;
      cardEls.website.textContent = url.hostname.replace(/^www\./, "") + path;
    } else {
      cardEls.website.removeAttribute("href");
      cardEls.website.textContent = PLACEHOLDER.website;
    }

    // Favorite color drives the card theme, plus a readable text color
    const hex = draft.color.toUpperCase();
    cardEls.color.textContent = hex;
    colorValue.textContent = hex;
    cardEls.root.style.setProperty("--accent", draft.color);
    cardEls.root.style.setProperty("--on-accent", getReadableTextColor(draft.color));

    const savedAt = profile.getSavedAt();
    cardEls.saved.textContent = savedAt ? formatTimestamp(savedAt) : "Not saved yet";

    // Show the "Unsaved" badge and enable Undo only when there are edits
    const unsaved = profile.hasUnsavedChanges();
    cardEls.badge.hidden = !unsaved;
    revertButton.disabled = !unsaved;
  }

  /** Flashes the card border so a save is easy to notice. */
  function flashCard() {
    cardEls.root.classList.remove("is-saved");
    void cardEls.root.offsetWidth; // forces the animation to restart
    cardEls.root.classList.add("is-saved");
  }

  /**
   * Fires on every keystroke in the profile form. One listener on the
   * form handles every input because events bubble up to the form.
   */
  function handleProfileInput(event) {
    const field = event.target.name;
    if (!(field in profileFields)) {
      return;
    }

    profile.setField(field, event.target.value);

    // If this field is already showing an error, re-check it as they
    // type so the message disappears the moment it's fixed
    if (event.target.classList.contains("is-invalid")) {
      validateProfileField(field);
    }
    if (field === "bio") {
      updateBioCounter();
    }

    setStatus(formStatus, "");
    renderCard();
  }

  /**
   * Checks a field when the user leaves it. Empty fields wait until
   * submit, so nobody gets scolded just for tabbing through the form.
   */
  function handleProfileBlur(event) {
    const field = event.target.name;
    if (field in profileValidators && event.target.value.trim() !== "") {
      validateProfileField(field);
    }
  }

  function handleProfileSubmit(event) {
    event.preventDefault();

    // map() runs every validator (instead of stopping at the first
    // failure), so all the problems show up at once
    const results = Object.keys(profileValidators).map((field) => ({
      field: field,
      ok: validateProfileField(field)
    }));
    const problems = results.filter((result) => !result.ok);

    if (problems.length > 0) {
      const message = problems.length === 1
        ? "One field needs a quick fix before saving."
        : problems.length + " fields need a quick fix before saving.";
      setStatus(formStatus, message, "error");
      profileFields[problems[0].field].input.focus();
      return;
    }

    const savedAt = profile.save();
    persist();
    renderCard();
    setStatus(formStatus, "Profile saved at " + new Date(savedAt).toLocaleTimeString() + ".", "success");
    flashCard();
  }

  function handleRevert() {
    profile.revert();
    fillProfileForm(profile.getDraft());
    clearProfileErrors();
    renderCard();
    setStatus(formStatus, "Changes undone. You're back to your last saved profile.");
  }

  function handleClear() {
    profile.clearDraft();
    fillProfileForm(profile.getDraft());
    clearProfileErrors();
    renderCard();

    const message = profile.hasUnsavedChanges()
      ? "Form cleared. Save to keep it blank, or press Undo changes to get your profile back."
      : "Form cleared.";
    setStatus(formStatus, message);
    profileFields.name.input.focus();
  }


  /* ---------- Step 7: task tracker ---------- */

  /**
   * Builds the <li> for one task. Text goes in with textContent (never
   * innerHTML), so a task title can't inject HTML or scripts into the page.
   */
  function buildTaskItem(task) {
    const item = document.createElement("li");
    item.className = "task" + (task.done ? " is-done" : "");
    item.dataset.id = task.id;
    item.dataset.priority = task.priority;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task__check";
    checkbox.id = "check-" + task.id;
    checkbox.checked = task.done;

    const body = document.createElement("div");
    body.className = "task__body";

    const title = document.createElement("label");
    title.className = "task__title";
    title.htmlFor = checkbox.id;
    title.textContent = task.title;

    // Small tags under the title: category, priority, due date
    const meta = document.createElement("div");
    meta.className = "task__meta";

    const tags = [
      { text: capitalize(task.category), className: "tag" },
      { text: capitalize(task.priority) + " priority", className: "tag tag--" + task.priority },
      { text: formatDue(task), className: "tag" + (isOverdue(task) ? " tag--overdue" : "") }
    ];
    tags.forEach((tag) => {
      const span = document.createElement("span");
      span.className = tag.className;
      span.textContent = tag.text;
      meta.appendChild(span);
    });

    body.append(title, meta);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "task__delete";
    deleteButton.setAttribute("aria-label", "Delete task: " + task.title);
    deleteButton.dataset.tooltip = "Delete task";
    deleteButton.textContent = "\u2715"; // the "x" symbol

    item.append(checkbox, body, deleteButton);
    return item;
  }

  /** Updates the four stat tiles, the progress bar, and the card's task row. */
  function renderStats(stats) {
    statOpen.textContent = stats.open;
    statDone.textContent = stats.done;
    statHigh.textContent = stats.high;
    statOverdue.textContent = stats.overdue;
    statOverdueTile.classList.toggle("is-alert", stats.overdue > 0);

    const percent = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100);
    progressFill.style.width = percent + "%";
    progressBar.setAttribute("aria-valuenow", String(percent));
    progressLabel.textContent = percent + "% complete";

    cardEls.tasks.textContent = stats.total === 0
      ? "None yet"
      : stats.open + " open, " + stats.done + " done";
  }

  /**
   * Redraws the task list from the store using the current view settings.
   * Pass a task id to give that task the slide-in animation.
   */
  function renderTasks(highlightId) {
    const visible = tasks.getView(view);
    const stats = tasks.getStats();

    // map() turns each task object into a list item element
    const items = visible.map(buildTaskItem);
    taskList.replaceChildren(...items);

    if (highlightId) {
      const fresh = items.find((item) => item.dataset.id === highlightId);
      if (fresh) {
        fresh.classList.add("is-new");
      }
    }

    taskCount.textContent = stats.total === 0
      ? ""
      : "Showing " + visible.length + " of " + stats.total + (stats.total === 1 ? " task" : " tasks");

    taskEmpty.hidden = visible.length > 0;
    taskEmpty.textContent = stats.total === 0
      ? "No tasks yet. Add your first one above."
      : "Nothing matches these filters. Try \"All\" or clear the search.";

    clearDoneButton.disabled = stats.done === 0;
    renderStats(stats);
  }

  /**
   * After the list redraws, puts keyboard focus back where it was
   * (or on the nearest task if that one is gone).
   */
  function restoreTaskFocus(id, selector, fallbackIndex) {
    const items = Array.from(taskList.children);
    const target = items.find((item) => item.dataset.id === id) ||
      items[Math.min(fallbackIndex, items.length - 1)];

    if (target) {
      target.querySelector(selector).focus();
    } else {
      taskTitle.focus();
    }
  }

  function announce(message) {
    taskAnnouncer.textContent = message;
  }

  function updateStatusButtons() {
    statusButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.status === view.status));
    });
  }

  /** Puts every search, filter, and sort control back to its default. */
  function resetFilters() {
    view.status = "all";
    view.category = "all";
    view.search = "";
    taskSearch.value = "";
    filterCategory.value = "all";
    updateStatusButtons();
  }

  function handleTaskSubmit(event) {
    event.preventDefault();

    const titleMessage = taskTitleValidator(taskTitle.value);
    const dueMessage = taskDueValidator(taskDue.value);
    setFieldError(taskTitle, taskTitleError, titleMessage);
    setFieldError(taskDue, taskDueError, dueMessage);

    if (titleMessage !== "") {
      taskTitle.focus();
      return;
    }
    if (dueMessage !== "") {
      taskDue.focus();
      return;
    }

    const task = tasks.add({
      title: taskTitle.value.trim(),
      category: taskCategory.value,
      priority: taskPriority.value,
      due: taskDue.value
    });

    // If the current filters would hide the new task, reset them so the
    // user actually sees what they just added
    const hidden = view.status === "done" ||
      (view.category !== "all" && view.category !== task.category) ||
      (view.search !== "" && !task.title.toLowerCase().includes(view.search.trim().toLowerCase()));
    if (hidden) {
      resetFilters();
    }

    persist();
    renderTasks(task.id);
    announce("Added task: " + task.title);

    taskForm.reset();
    taskTitle.focus();
  }

  // Checking a box toggles that task. One listener on the whole list
  // (event delegation) covers every task, even ones added later.
  function handleTaskToggle(event) {
    if (!event.target.classList.contains("task__check")) {
      return;
    }

    const item = event.target.closest(".task");
    const index = Array.from(taskList.children).indexOf(item);
    const id = item.dataset.id;

    tasks.toggle(id);
    persist();
    renderTasks();
    announce(event.target.checked ? "Marked as done." : "Marked as not done.");
    restoreTaskFocus(id, ".task__check", index);
  }

  function handleTaskDelete(event) {
    const button = event.target.closest(".task__delete");
    if (!button) {
      return;
    }

    const item = button.closest(".task");
    const index = Array.from(taskList.children).indexOf(item);
    const removed = tasks.remove(item.dataset.id);

    persist();
    renderTasks();
    if (removed) {
      announce("Deleted task: " + removed.title);
    }
    restoreTaskFocus(null, ".task__delete", index);
  }

  function handleClearCompleted() {
    const count = tasks.clearCompleted();
    persist();
    renderTasks();
    announce("Removed " + count + (count === 1 ? " finished task." : " finished tasks."));

    // The button is now disabled, so move focus somewhere useful
    restoreTaskFocus(null, ".task__check", 0);
  }


  /* ---------- Step 8: JSON storage, import, and export ---------- */

  /** Gathers everything worth saving into one plain object. */
  function buildSnapshot() {
    return {
      app: "personal-dashboard",
      version: 2,
      savedAt: new Date().toISOString(),
      settings: { theme: settings.theme },
      profile: profile.getSaved(),
      profileSavedAt: profile.getSavedAt(),
      tasks: tasks.getAll()
    };
  }

  /**
   * Keeps only the profile fields the dashboard knows about, and only
   * string values. reduce() builds the clean object one key at a time.
   */
  function cleanProfile(raw) {
    const source = raw !== null && typeof raw === "object" ? raw : {};

    const clean = Object.keys(DEFAULT_PROFILE).reduce((result, key) => {
      result[key] = typeof source[key] === "string" ? source[key].trim() : DEFAULT_PROFILE[key];
      return result;
    }, {});

    if (!/^#[0-9a-f]{6}$/i.test(clean.color)) {
      clean.color = DEFAULT_PROFILE.color;
    }
    return clean;
  }

  /** A task from JSON needs to be an object with a non-empty title. */
  function isTaskLike(raw) {
    return raw !== null && typeof raw === "object" && typeof raw.title === "string" && raw.title.trim() !== "";
  }

  /** Fills in safe defaults for any missing or unexpected task values. */
  function cleanTask(raw) {
    return {
      id: typeof raw.id === "string" && raw.id !== "" ? raw.id : nextTaskId(),
      title: raw.title.trim().slice(0, LIMITS.taskTitle),
      category: CATEGORIES.includes(raw.category) ? raw.category : "personal",
      priority: PRIORITIES.includes(raw.priority) ? raw.priority : "medium",
      due: typeof raw.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.due) ? raw.due : "",
      done: raw.done === true,
      createdAt: typeof raw.createdAt === "string" && !isNaN(Date.parse(raw.createdAt))
        ? raw.createdAt
        : new Date().toISOString()
    };
  }

  /**
   * Checks the shape of parsed JSON and returns either { error } or the
   * cleaned profile, tasks, and theme ready to load.
   */
  function readSnapshot(data) {
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      return { error: "The JSON should be one object with \"profile\" and \"tasks\" inside it." };
    }
    if (!Array.isArray(data.tasks)) {
      return { error: "The JSON needs a \"tasks\" list written as an array, like \"tasks\": []." };
    }

    // filter() drops anything that isn't a usable task, map() cleans the
    // rest, and a second map() swaps out any duplicate ids
    const seenIds = new Set();
    const cleanTasks = data.tasks
      .filter(isTaskLike)
      .map(cleanTask)
      .map((task) => {
        const unique = seenIds.has(task.id) ? { ...task, id: nextTaskId() } : task;
        seenIds.add(unique.id);
        return unique;
      });

    const theme = data.settings && (data.settings.theme === "dark" || data.settings.theme === "light")
      ? data.settings.theme
      : null;

    return {
      profile: cleanProfile(data.profile),
      profileSavedAt: typeof data.profileSavedAt === "string" ? data.profileSavedAt : null,
      tasks: cleanTasks,
      skipped: data.tasks.length - cleanTasks.length,
      theme: theme
    };
  }

  /**
   * Turns pasted text into data. JSON.parse() throws on bad JSON, so
   * try/catch turns that into a friendly message instead of a crash.
   */
  function parseSnapshotText(text) {
    if (text.trim() === "") {
      return { error: "Paste some JSON into the box first." };
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      return { error: "That isn't valid JSON yet. Check for a missing comma, quote, or bracket. (" + error.message + ")" };
    }
    return readSnapshot(data);
  }

  /** Loads a cleaned snapshot into the stores and redraws everything. */
  function applySnapshot(snapshot) {
    profile.load(snapshot.profile, snapshot.profileSavedAt);
    tasks.replaceAll(snapshot.tasks);
    applyTheme(snapshot.theme || settings.theme);

    fillProfileForm(profile.getDraft());
    clearProfileErrors();
    renderCard();
    renderTasks();
  }

  /** Saves the current state as JSON and refreshes the JSON viewer. */
  function persist() {
    const result = storage.save(buildSnapshot());
    const sizeKb = (new Blob([result.json]).size / 1024).toFixed(1);
    const where = result.persisted
      ? "saved to localStorage"
      : "kept in memory only (this browser blocked localStorage)";

    jsonOutput.textContent = result.json;
    jsonMeta.textContent = sizeKb + " KB, " + where + " at " + new Date().toLocaleTimeString() + ".";
  }

  function copyJson() {
    const text = jsonOutput.textContent;

    // Fallback: select the text so the user can press Ctrl+C themselves
    function selectInstead() {
      const range = document.createRange();
      range.selectNodeContents(jsonOutput);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      setStatus(jsonStatus, "Copying is blocked here, so the JSON is selected. Press Ctrl+C (Cmd+C on a Mac).");
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text)
        .then(() => setStatus(jsonStatus, "JSON copied to your clipboard.", "success"))
        .catch(selectInstead);
    } else {
      selectInstead();
    }
  }

  /** Builds a .json file in memory and clicks a hidden link to download it. */
  function downloadJson() {
    const blob = new Blob([jsonOutput.textContent], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dashboard-data.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(jsonStatus, "Downloaded dashboard-data.json.", "success");
  }

  function editJsonCopy() {
    jsonInput.value = jsonOutput.textContent;
    setFieldError(jsonInput, jsonError, "");
    jsonInput.focus();
    setStatus(jsonStatus, "A copy of your data is in the import box. Edit it, then press Import.");
  }

  function handleImport() {
    const result = parseSnapshotText(jsonInput.value);

    if (result.error) {
      setFieldError(jsonInput, jsonError, result.error);
      setStatus(jsonStatus, "");
      jsonInput.focus();
      return;
    }

    setFieldError(jsonInput, jsonError, "");
    resetFilters();
    applySnapshot(result);
    persist();

    let message = "Imported " + result.tasks.length + (result.tasks.length === 1 ? " task" : " tasks") + " and your profile.";
    if (result.skipped > 0) {
      message += " Skipped " + result.skipped + " item(s) without a title.";
    }
    setStatus(jsonStatus, message, "success");
  }

  /** Example tasks with dates relative to today, so overdue and upcoming both show up. */
  function buildSampleTasks() {
    const now = Date.now();
    const samples = [
      { title: "Submit INFO 350 Project 2", category: "school", priority: "high", due: addDays(2) },
      { title: "Leave peer review comments", category: "school", priority: "medium", due: addDays(7) },
      { title: "Tune a noisy Splunk alert", category: "work", priority: "high", due: addDays(-1) },
      { title: "Update resume with internship work", category: "personal", priority: "medium", due: "" },
      { title: "Read about JSON and REST APIs", category: "school", priority: "low", due: addDays(10), done: true },
      { title: "Grocery run", category: "personal", priority: "low", due: addDays(1) }
    ];

    // Stagger createdAt by a minute each so "Newest first" has an order
    return samples.map((sample, index) =>
      cleanTask({ ...sample, createdAt: new Date(now - index * 60000).toISOString() })
    );
  }

  function loadSampleTasks() {
    if (tasks.getStats().total > 0 && !window.confirm("Replace your current tasks with the sample list?")) {
      return;
    }
    tasks.replaceAll(buildSampleTasks());
    resetFilters();
    persist();
    renderTasks();
    setStatus(jsonStatus, "Sample tasks loaded.", "success");
  }

  function resetEverything() {
    if (!window.confirm("Erase your profile and all tasks? This can't be undone.")) {
      return;
    }
    storage.clear();
    profile.reset();
    tasks.replaceAll([]);
    resetFilters();

    fillProfileForm(profile.getDraft());
    clearProfileErrors();
    setStatus(formStatus, "");
    renderCard();
    renderTasks();
    persist();
    setStatus(jsonStatus, "Everything was reset.");
  }


  /* ---------- Step 9: theme ---------- */

  function applyTheme(theme) {
    settings.theme = theme;
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
  }

  function toggleTheme() {
    applyTheme(settings.theme === "dark" ? "light" : "dark");
    persist();
  }


  /* ---------- Step 10: connect the events ---------- */

  // Profile
  profileForm.addEventListener("input", handleProfileInput);
  profileForm.addEventListener("focusout", handleProfileBlur); // blur doesn't bubble, focusout does
  profileForm.addEventListener("submit", handleProfileSubmit);
  revertButton.addEventListener("click", handleRevert);
  clearButton.addEventListener("click", handleClear);

  // Task form: re-check a field as the user fixes it
  taskForm.addEventListener("submit", handleTaskSubmit);
  taskTitle.addEventListener("input", () => {
    if (taskTitle.classList.contains("is-invalid")) {
      setFieldError(taskTitle, taskTitleError, taskTitleValidator(taskTitle.value));
    }
  });
  taskDue.addEventListener("change", () => {
    setFieldError(taskDue, taskDueError, taskDueValidator(taskDue.value));
  });

  // Task list (event delegation)
  taskList.addEventListener("change", handleTaskToggle);
  taskList.addEventListener("click", handleTaskDelete);
  clearDoneButton.addEventListener("click", handleClearCompleted);

  // Search, filter, sort
  taskSearch.addEventListener("input", () => {
    view.search = taskSearch.value;
    renderTasks();
  });
  statusButtons.forEach((button) => {
    button.addEventListener("click", () => {
      view.status = button.dataset.status;
      updateStatusButtons();
      renderTasks();
    });
  });
  filterCategory.addEventListener("change", () => {
    view.category = filterCategory.value;
    renderTasks();
  });
  sortSelect.addEventListener("change", () => {
    view.sort = sortSelect.value;
    renderTasks();
  });

  // JSON panel
  copyJsonButton.addEventListener("click", copyJson);
  downloadJsonButton.addEventListener("click", downloadJson);
  editJsonButton.addEventListener("click", editJsonCopy);
  importJsonButton.addEventListener("click", handleImport);
  sampleJsonButton.addEventListener("click", loadSampleTasks);
  resetAllButton.addEventListener("click", resetEverything);
  jsonInput.addEventListener("input", () => {
    if (jsonInput.classList.contains("is-invalid")) {
      setFieldError(jsonInput, jsonError, "");
    }
  });

  // Theme
  themeToggle.addEventListener("click", toggleTheme);


  /* ---------- Step 11: start up ----------
     Read saved JSON if there is any. On a first visit, start with
     sample tasks and match the system's light or dark setting. */

  function init() {
    const stored = storage.load();
    const snapshot = stored ? readSnapshot(stored) : null;

    if (snapshot && !snapshot.error) {
      applySnapshot(snapshot);
    } else {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      tasks.replaceAll(buildSampleTasks());
      applySnapshot({
        profile: DEFAULT_PROFILE,
        profileSavedAt: null,
        tasks: tasks.getAll(),
        theme: prefersDark ? "dark" : "light"
      });
    }

    persist();
  }

  init();
})();
