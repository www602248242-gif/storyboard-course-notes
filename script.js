(function () {
  const lessons = window.COURSE_LESSONS || [];
  const knowledge = window.COURSE_KNOWLEDGE || {};
  const nav = document.getElementById("lesson-nav");
  const content = document.getElementById("lesson-content");
  const printButton = document.getElementById("print-button");
  const copyButton = document.getElementById("copy-button");
  const count = document.getElementById("lesson-count");
  const courseGraphContainer = document.getElementById("course-knowledge-graph");
  const courseGraphDetail = document.getElementById("course-knowledge-detail");
  const lessonFilterControls = document.getElementById("lesson-filter-controls");

  count.textContent = `${lessons.length} 次课`;

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function renderList(items, className = "plain-list") {
    return `<ul class="${className}">${items.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  function lessonName(id) {
    const lesson = lessons.find(item => item.id === id);
    if (!lesson) return id;
    const labels = {
      "01": "第一次课",
      "02": "第二次课",
      "03": "第三次课",
      "04": "第四次课",
      "05": "第五次课",
      "06": "第六次课",
      "07": "第七次课",
      "08": "第八次课",
      "09": "第九次课",
      "10": "第十次课",
      "11": "第十一次课"
    };
    return labels[lesson.number] || `第${Number(lesson.number)}次课`;
  }

  function renderKnowledgeDetail(detail, node, typeLabels = {}) {
    if (!detail || !node) return;
    const lessonBadges = (node.lessons || [])
      .map(id => `<span>${escapeHtml(lessonName(id))}</span>`)
      .join("");
    detail.innerHTML = `
      <p class="detail-kicker">${escapeHtml(typeLabels[node.type] || "知识节点")}</p>
      <h3>${escapeHtml(node.label)}</h3>
      <p>${escapeHtml(node.description || "")}</p>
      ${lessonBadges ? `<div class="lesson-badges" aria-label="出现课次">${lessonBadges}</div>` : ""}
      <p class="detail-tip">选择图中的其他节点，查看它与本课内容的关系。</p>`;
  }

  function renderKnowledgeGraph(container, detail, graph, options = {}) {
    if (!container || !graph?.nodes?.length) return null;
    const nodesById = new Map(graph.nodes.map(node => [node.id, node]));
    const edges = (graph.edges || []).filter(([from, to]) => nodesById.has(from) && nodesById.has(to));
    const lessonMeta = node => (node.lessons || []).map(id => lessonName(id)).join(" · ");

    container.innerHTML = `
      <div class="knowledge-stage" style="--graph-height:${Number(graph.height) || 520}px">
        <svg class="knowledge-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${edges.map(([from, to]) => {
            const a = nodesById.get(from);
            const b = nodesById.get(to);
            return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" data-from="${escapeHtml(from)}" data-to="${escapeHtml(to)}"></line>`;
          }).join("")}
        </svg>
        ${graph.nodes.map(node => `
          <button class="knowledge-node node-${escapeHtml(node.type)}" type="button"
            style="left:${node.x}%;top:${node.y}%;"
            data-node-id="${escapeHtml(node.id)}"
            data-node-type="${escapeHtml(node.type)}"
            data-lessons="${escapeHtml((node.lessons || []).join(" "))}"
            aria-label="查看知识节点：${escapeHtml(node.label)}">
            <strong>${escapeHtml(node.label)}</strong>
            ${options.showLessonMeta && node.lessons?.length ? `<small>${escapeHtml(lessonMeta(node))}</small>` : ""}
          </button>`).join("")}
      </div>`;

    const nodeButtons = Array.from(container.querySelectorAll(".knowledge-node"));
    const edgeLines = Array.from(container.querySelectorAll(".knowledge-edges line"));

    function selectNode(id) {
      const node = nodesById.get(id);
      if (!node) return;
      nodeButtons.forEach(button => button.classList.toggle("selected", button.dataset.nodeId === id));
      edgeLines.forEach(line => {
        const connected = line.dataset.from === id || line.dataset.to === id;
        line.classList.toggle("selected", connected);
      });
      renderKnowledgeDetail(detail, node, knowledge.typeLabels);
    }

    nodeButtons.forEach(button => button.addEventListener("click", () => selectNode(button.dataset.nodeId)));
    selectNode(graph.nodes[0].id);

    return {
      applyFilters(type = "all", lesson = "all") {
        nodeButtons.forEach(button => {
          const node = nodesById.get(button.dataset.nodeId);
          const typeMatch = type === "all" || node.type === type || node.type === "core";
          const lessonMatch = lesson === "all" || (node.lessons || []).includes(lesson);
          button.classList.toggle("dimmed", !typeMatch || !lessonMatch);
        });
        edgeLines.forEach(line => {
          const from = nodesById.get(line.dataset.from);
          const to = nodesById.get(line.dataset.to);
          const typeMatch = type === "all" || from.type === type || to.type === type || from.type === "core" || to.type === "core";
          const lessonMatch = lesson === "all" || ((from.lessons || []).includes(lesson) && (to.lessons || []).includes(lesson));
          line.classList.toggle("dimmed", !typeMatch || !lessonMatch);
        });
      }
    };
  }

  function renderReadingTable(headers, rows, label = headers.join("、")) {
    return `<div class="reading-table-scroll" tabindex="0" role="region" aria-label="${escapeHtml(label)}">
      <table class="reading-table">
        <thead><tr>${headers.map(header => `<th scope="col">${escapeHtml(header)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(([label, ...cells]) => `<tr>
          <th scope="row">${escapeHtml(label)}</th>
          ${cells.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
    </div>`;
  }

  function renderReading(reading) {
    if (!reading) return "";
    return `<section class="content-section" aria-labelledby="reading-title">
      <div class="section-heading"><p>TEXTBOOK</p><h2 id="reading-title">${escapeHtml(reading.title)}</h2></div>
      <p class="section-intro">${escapeHtml(reading.source)}</p>
      ${renderReadingTable(["分析问题", "叙事判断", "影像化示例"], reading.rows)}
      <h3>用光线安排信息揭示</h3>
      <p>${escapeHtml(reading.light)}</p>
      <h3>镜头选择与叙事作用</h3>
      ${renderReadingTable(["镜头选择", "叙事问题"], reading.choices)}
    </section>`;
  }

  function renderCaseLink(item) {
    return item.url ? `<a class="case-link" href="${escapeHtml(item.url)}">${escapeHtml(item.linkText)}</a>` : "";
  }

  function renderCaseStudies(studies) {
    if (!studies?.length) return "";
    return `<section class="content-section case-study-section" aria-labelledby="case-study-title">
      <h2 id="case-study-title">案例精读</h2>
      ${studies.map(study => `<article class="case-study">
        <h3>${escapeHtml(study.title)}</h3>
        <p class="case-study-clip">${escapeHtml(study.clip)}</p>
        <p>${escapeHtml(study.point)}</p>
        ${renderReadingTable(["停看位置", "画面与声音", "讲解要点"], study.rows, study.title)}
        <div class="case-study-discussion">
          <h4>课堂对照</h4>
          <p>${escapeHtml(study.discussion)}</p>
        </div>
        ${study.links?.length ? `<p class="case-study-links">${study.links.map(renderCaseLink).join("")}</p>` : ""}
      </article>`).join("")}
    </section>`;
  }

  function initCaseDirectory() {
    const directory = document.getElementById("case-directory");
    const results = document.getElementById("case-directory-results");
    const count = document.getElementById("case-directory-count");
    const feedback = document.getElementById("case-directory-feedback");
    const search = document.getElementById("case-directory-search");
    const lessonFilter = document.getElementById("case-directory-lesson");
    const viewButtons = [...directory.querySelectorAll("[data-case-view]")];
    const addButton = document.getElementById("case-entry-add");
    const editor = document.getElementById("case-editor");
    const editorTitle = document.getElementById("case-editor-title");
    const form = document.getElementById("case-entry-form");
    const titleField = document.getElementById("case-entry-title");
    const statusField = document.getElementById("case-entry-status");
    const lessonField = document.getElementById("case-entry-lesson");
    const noteField = document.getElementById("case-entry-note");
    const cancelButton = document.getElementById("case-entry-cancel");
    const removeButton = document.getElementById("case-entry-remove");
    const storageKey = "storyboard-course-notes:case-entries";
    const grouped = new Map();
    const gaps = [];
    let activeView = "covered";
    let editingId = "";
    let editorTrigger = addButton;

    function addGap(item, lessonId) {
      gaps.push({ title: item.name, uses: [{ ...item, lessonId }], badge: "课堂记录待补" });
    }

    lessons.forEach(lesson => {
      const lessonId = lesson.id;
      lesson.cases.forEach(item => {
        const title = item.work || item.name;
        if (!grouped.has(title)) grouped.set(title, { title, uses: [] });
        grouped.get(title).uses.push({ ...item, lessonId });
        if (item.needsDetails) addGap(item, lessonId);
      });
      if (lesson.caseNote) addGap({ name: lesson.title, note: lesson.caseNote }, lessonId);
    });

    const options = lessons.map(lesson =>
      `<option value="${escapeHtml(lesson.id)}">${escapeHtml(lessonName(lesson.id))}</option>`
    ).join("");
    [lessonField, lessonFilter].forEach(select => select.insertAdjacentHTML("beforeend", options));

    function readEntries() {
      try {
        const entries = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
        return Array.isArray(entries)
          ? entries.filter(entry => typeof entry?.id === "string" && typeof entry.title === "string")
          : [];
      } catch {
        return [];
      }
    }

    function saveEntries(entries) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(entries));
        return true;
      } catch {
        feedback.textContent = "浏览器未能保存这次修改。";
        return false;
      }
    }

    function renderDirectoryCase(row) {
      const courseIds = [...new Set(row.uses.map(use => use.lessonId).filter(Boolean))];
      const descriptions = row.uses.filter(use => use.label || use.note || use.lessonId || use.url);
      return `<details class="directory-case">
        <summary>
          <strong>${escapeHtml(row.title)}</strong>
          <span class="directory-case-meta">
            ${courseIds.map(id => `<span>${escapeHtml(lessonName(id))}</span>`).join("")}
            ${row.badge ? `<span class="directory-case-badge">${escapeHtml(row.badge)}</span>` : ""}
          </span>
        </summary>
        <div class="directory-case-body">
          ${descriptions.map(use => `
            <div class="directory-case-use">
              ${use.label ? `<p class="directory-case-label">${escapeHtml(use.label)}</p>` : ""}
              ${use.name !== row.title ? `<strong>${escapeHtml(use.name)}</strong>` : ""}
              ${use.note ? `<p>${escapeHtml(use.note)}</p>` : ""}
              <div class="directory-case-links">
                ${use.lessonId ? `<a href="#${escapeHtml(use.lessonId)}">查看${escapeHtml(lessonName(use.lessonId))}</a>` : ""}
                ${renderCaseLink(use)}
              </div>
            </div>`).join("")}
          ${row.entry ? `<button class="map-control directory-case-edit" type="button" data-case-edit="${escapeHtml(row.entry.id)}">编辑补录</button>` : ""}
        </div>
      </details>`;
    }

    function renderDirectory() {
      const manual = readEntries().filter(entry => entry.status === activeView).map(entry => ({
        title: entry.title,
        uses: [{ name: entry.title, lessonId: entry.lessonId, note: entry.note }],
        badge: "我的补录",
        entry
      }));
      const rows = activeView === "covered" ? [...manual, ...grouped.values()] : [...manual, ...gaps];
      const course = lessonFilter.value;
      const keywords = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const matches = rows.flatMap(row => {
        const uses = row.uses.filter(use => !course || use.lessonId === course);
        if (!uses.length) return [];
        const text = [row.title, ...uses.flatMap(use => [use.name, use.label, use.note, lessonName(use.lessonId)])]
          .join(" ").toLowerCase();
        return keywords.every(word => text.includes(word)) ? [{ ...row, uses }] : [];
      });
      const records = matches.reduce((total, row) => total + row.uses.length, 0);
      count.textContent = activeView === "covered"
        ? `${matches.length} 项案例与资源 · ${records} 条记录`
        : `${matches.length} 项待补充`;
      const firstPage = matches.slice(0, 12).map(renderDirectoryCase).join("");
      const remaining = matches.slice(12).map(renderDirectoryCase).join("");
      results.innerHTML = firstPage || '<p class="case-directory-empty">当前没有符合条件的案例。</p>';
      if (remaining) {
        results.insertAdjacentHTML("beforeend", `<details class="directory-case-more">
          <summary>其余 ${matches.length - 12} 项</summary>${remaining}
        </details>`);
      }
    }

    function setView(view) {
      activeView = view;
      viewButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.caseView === view)));
      renderDirectory();
    }

    function openEditor(entry, trigger) {
      feedback.textContent = "";
      editorTrigger = trigger;
      editingId = entry?.id || "";
      editorTitle.textContent = editingId ? "编辑补录" : "补录案例";
      titleField.value = entry?.title || "";
      statusField.value = entry?.status || "pending";
      lessonField.value = entry?.lessonId || lessonFilter.value;
      noteField.value = entry?.note || "";
      removeButton.hidden = !editingId;
      editor.hidden = false;
      addButton.setAttribute("aria-expanded", "true");
      titleField.focus();
    }

    function closeEditor(target) {
      editor.hidden = true;
      addButton.setAttribute("aria-expanded", "false");
      (target.isConnected ? target : addButton).focus();
    }

    addButton.addEventListener("click", () => {
      if (editor.hidden) openEditor(null, addButton);
      else titleField.focus();
    });
    cancelButton.addEventListener("click", () => closeEditor(editorTrigger));
    viewButtons.forEach(button => button.addEventListener("click", () => setView(button.dataset.caseView)));
    search.addEventListener("input", renderDirectory);
    lessonFilter.addEventListener("change", renderDirectory);
    window.addEventListener("storage", event => {
      if (event.key === storageKey || event.key === null) renderDirectory();
    });
    results.addEventListener("click", event => {
      const button = event.target.closest("[data-case-edit]");
      if (!button) return;
      const entry = readEntries().find(item => item.id === button.dataset.caseEdit);
      if (entry) openEditor(entry, button);
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const title = titleField.value.trim();
      if (!title) {
        titleField.value = "";
        titleField.reportValidity();
        return;
      }
      const entry = {
        id: editingId || window.crypto.randomUUID(),
        title,
        status: statusField.value,
        lessonId: lessonField.value,
        note: noteField.value.trim()
      };
      if (!saveEntries([entry, ...readEntries().filter(item => item.id !== entry.id)])) return;
      search.value = "";
      lessonFilter.value = "";
      setView(entry.status);
      closeEditor(addButton);
      feedback.textContent = "案例已保存。";
    });
    removeButton.addEventListener("click", () => {
      if (!editingId || !saveEntries(readEntries().filter(entry => entry.id !== editingId))) return;
      closeEditor(addButton);
      renderDirectory();
      feedback.textContent = "补录已移除。";
    });
    renderDirectory();
  }

  function renderActivityDetails(activity) {
    return `<p>${escapeHtml(activity.action)}</p>
      ${activity.options ? renderList(activity.options, "activity-options") : ""}
      <dl class="activity-evidence">
        <dt>观察与产出</dt><dd>${escapeHtml(activity.evidence)}</dd>
      </dl>`;
  }

  function renderMapNode(title, label, detail) {
    return `<li><details class="map-node">
      <summary>${escapeHtml(title)}</summary>
      <div class="map-node-detail">
        <p class="map-node-label">${escapeHtml(label)}</p>
        ${detail}
      </div>
    </details></li>`;
  }

  function renderMapBranch(type, heading, nodes, note) {
    return `<section class="map-branch" data-map-branch="${type}">
      <h3>${heading} <span>${nodes.length} 项</span></h3>
      ${note ? `<p class="map-note">${escapeHtml(note)}</p>` : ""}
      ${nodes.length ? `<ul class="map-nodes" role="list">${nodes.join("")}</ul>` : ""}
    </section>`;
  }

  function renderMapBranches(lesson) {
    const cases = lesson.cases.map(item => renderMapNode(
      item.name, item.label, `<p>${escapeHtml(item.note)}</p>${renderCaseLink(item)}`
    ));
    const activities = lesson.activities.map(activity => renderMapNode(
      activity.title, activity.stage, renderActivityDetails(activity)
    ));
    return `<div class="map-branches">
      ${renderMapBranch("case", "案例与资源", cases, lesson.caseNote)}
      ${renderMapBranch("activity", "课堂活动", activities, lesson.activityNote)}
    </div>`;
  }

  function initCourseMap() {
    const tree = document.getElementById("course-map");
    const lessonFilter = document.getElementById("course-map-lesson");
    const toggle = document.getElementById("course-map-toggle");
    const status = document.getElementById("course-map-status");
    const typeButtons = [...document.querySelectorAll("[data-map-filter]")];
    let filterType = "all";

    lessonFilter.insertAdjacentHTML("beforeend", lessons.map(lesson =>
      `<option value="${escapeHtml(lesson.id)}">${escapeHtml(lessonName(lesson.id))}</option>`
    ).join(""));
    tree.innerHTML = lessons.map((lesson, index) => `
      <details class="map-unit" data-map-lesson="${escapeHtml(lesson.id)}"${index === 0 ? " open" : ""}>
        <summary>
          <span class="map-unit-number">${escapeHtml(lesson.number)}</span>
          <strong>${escapeHtml(lesson.title)}</strong>
          <span class="map-unit-count">${lesson.cases.length} 项案例与资源 · ${lesson.activities.length} 项活动</span>
        </summary>
        <div class="map-unit-body">
          ${renderMapBranches(lesson)}
          <a class="map-lesson-link" href="#${escapeHtml(lesson.id)}">查看${escapeHtml(lessonName(lesson.id))}正文</a>
        </div>
      </details>`).join("");

    const units = [...tree.querySelectorAll("[data-map-lesson]")];
    const branches = [...tree.querySelectorAll("[data-map-branch]")];

    function updateToggle() {
      toggle.textContent = units.every(unit => unit.open) ? "收起全部课次" : "展开全部课次";
    }

    function applyFilters() {
      const filterLesson = lessonFilter.value;
      const visibleLessons = lessons.filter(lesson => filterLesson === "all" || lesson.id === filterLesson);
      units.forEach(unit => {
        unit.hidden = filterLesson !== "all" && unit.dataset.mapLesson !== filterLesson;
        if (filterLesson !== "all" && !unit.hidden) unit.open = true;
      });
      branches.forEach(branch => {
        branch.hidden = filterType !== "all" && branch.dataset.mapBranch !== filterType;
      });
      const caseCount = visibleLessons.reduce((total, lesson) => total + lesson.cases.length, 0);
      const activityCount = visibleLessons.reduce((total, lesson) => total + lesson.activities.length, 0);
      const totals = [];
      if (filterType !== "activity") totals.push(`${caseCount} 项案例与资源`);
      if (filterType !== "case") totals.push(`${activityCount} 项课堂活动`);
      status.textContent = [`${visibleLessons.length} 次课`, ...totals].join(" · ");
      toggle.hidden = filterLesson !== "all";
      updateToggle();
    }

    typeButtons.forEach(button => {
      button.addEventListener("click", () => {
        filterType = button.dataset.mapFilter;
        typeButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        applyFilters();
      });
    });
    lessonFilter.addEventListener("change", applyFilters);
    units.forEach(unit => unit.addEventListener("toggle", updateToggle));
    toggle.addEventListener("click", () => {
      const open = units.some(unit => !unit.open);
      units.forEach(unit => { unit.open = open; });
      updateToggle();
    });
    applyFilters();
  }

  function renderActivities(lesson) {
    const items = lesson.activities.map(activity => `
      <li class="route-item">
        <p class="route-time">${escapeHtml(activity.stage)}</p>
        <div>
          <h3>${escapeHtml(activity.title)}</h3>
          ${renderActivityDetails(activity)}
        </div>
      </li>`).join("");
    return `<section class="content-section activity-section" aria-labelledby="activities-title">
      <div class="section-heading"><p>ACTIVITIES</p><h2 id="activities-title">课堂活动设计</h2></div>
      ${lesson.activityNote ? `<p class="section-intro">${escapeHtml(lesson.activityNote)}</p>` : ""}
      <ol class="route-list activity-list">${items}</ol>
    </section>`;
  }

  function renderLesson(lesson) {
    const route = lesson.route.map(item => `
      <li class="route-item">
        <p class="route-time">${escapeHtml(item.time)}</p>
        <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></div>
      </li>`).join("");

    const cases = lesson.cases.map(item => `
      <article class="case-card">
        <p>${escapeHtml(item.label)}</p>
        <h3>${escapeHtml(item.name)}</h3>
        <span>${escapeHtml(item.note)}</span>
        ${renderCaseLink(item)}
      </article>`).join("");

    content.innerHTML = `
      <header class="lesson-heading" id="${escapeHtml(lesson.id)}">
        <div class="lesson-number">${escapeHtml(lesson.number)}</div>
        <div>
          <p class="eyebrow">${escapeHtml(lesson.subtitle)}</p>
          <h2>${escapeHtml(lesson.title)}</h2>
          <p class="lesson-summary">${escapeHtml(lesson.summary)}</p>
        </div>
      </header>

      <section class="focus-panel" aria-labelledby="focus-title">
        <p id="focus-title">本课核心问题</p>
        <blockquote>${escapeHtml(lesson.focus)}</blockquote>
        <span>${escapeHtml(lesson.duration)}</span>
      </section>

      ${renderCaseStudies(lesson.caseStudies)}

      ${renderActivities(lesson)}

      <section class="content-section lesson-network-section" aria-labelledby="lesson-network-title">
        <div class="section-heading"><p>KNOWLEDGE MAP</p><h2 id="lesson-network-title">本课知识图谱</h2></div>
        ${renderMapBranches(lesson)}
        ${knowledge.lessons?.[lesson.id] ? `<details class="knowledge-concepts">
          <summary>本课核心概念关系图</summary>
          <div class="knowledge-shell lesson-knowledge-shell">
            <div class="knowledge-canvas" id="lesson-knowledge-graph" aria-label="${escapeHtml(lesson.title)}知识网络图"></div>
            <aside class="knowledge-detail" id="lesson-knowledge-detail" aria-live="polite"></aside>
          </div>
          <p class="network-hint">点击节点查看说明；在手机上可左右移动网络图。</p>
        </details>` : ""}
      </section>

      <section class="content-section">
        <div class="section-heading"><p>ACTUAL ROUTE</p><h2>实际授课路线</h2></div>
        <ol class="route-list">${route}</ol>
      </section>

      <section class="content-section split-section">
        <div class="section-heading"><p>VIEWING LENS</p><h2>课堂中持续追问的判断</h2></div>
        ${renderList(lesson.principles, "numbered-list")}
      </section>

      ${cases ? `<section class="content-section">
        <div class="section-heading"><p>CASES</p><h2>案例在课堂中的作用</h2></div>
        <div class="case-grid">${cases}</div>
      </section>` : ""}

      ${renderReading(lesson.reading)}

      <section class="practice-panel">
        <div>
          <p class="eyebrow">STUDENT OUTPUT</p>
          <h2>${escapeHtml(lesson.practice.title)}</h2>
          <p>${escapeHtml(lesson.practice.text)}</p>
        </div>
        <dl><dt>课堂产出</dt><dd>${escapeHtml(lesson.practice.output)}</dd></dl>
      </section>

      <section class="content-section reflection-grid">
        <article><p class="section-kicker positive">有效之处</p>${renderList(lesson.worked)}</article>
        <article><p class="section-kicker caution">不足与原因</p>${renderList(lesson.issues)}</article>
      </section>

      ${lesson.next.length ? `<section class="content-section next-section">
        <div class="section-heading"><p>NEXT ITERATION</p><h2>下次授课直接调整</h2></div>
        ${renderList(lesson.next, "check-list")}
      </section>` : ""}

      <section class="question-section">
        <p class="eyebrow">CLASSROOM QUESTIONS</p>
        <h2>可直接使用的课堂提问</h2>
        <div class="question-grid">${lesson.questions.map(question => `<p>${escapeHtml(question)}</p>`).join("")}</div>
      </section>`;

    const lessonGraph = knowledge.lessons?.[lesson.id];
    if (lessonGraph) {
      renderKnowledgeGraph(
        document.getElementById("lesson-knowledge-graph"),
        document.getElementById("lesson-knowledge-detail"),
        lessonGraph
      );
    }
  }

  function setActiveLesson(id, updateHash = true) {
    const lesson = lessons.find(item => item.id === id) || lessons[0];
    if (!lesson) return;
    renderLesson(lesson);
    nav.querySelectorAll("button").forEach(button => {
      const active = button.dataset.lesson === lesson.id;
      button.classList.toggle("active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
    if (updateHash) history.replaceState(null, "", `#${lesson.id}`);
    document.title = `${lesson.title}｜分镜头设计教学复盘`;
  }

  lessons.forEach(lesson => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.lesson = lesson.id;
    button.innerHTML = `<span>${lesson.number}</span><strong>${escapeHtml(lesson.title)}</strong><small>${escapeHtml(lesson.duration)}</small>`;
    button.addEventListener("click", () => {
      setActiveLesson(lesson.id);
      if (window.matchMedia("(max-width: 760px)").matches) content.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    nav.appendChild(button);

    const filterButton = document.createElement("button");
    filterButton.className = "lesson-filter";
    filterButton.type = "button";
    filterButton.dataset.lessonFilter = lesson.id;
    filterButton.setAttribute("aria-pressed", "false");
    filterButton.textContent = lessonName(lesson.id);
    lessonFilterControls?.appendChild(filterButton);
  });

  printButton.addEventListener("click", () => window.print());
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copyButton.textContent = "已复制";
      setTimeout(() => { copyButton.textContent = "复制链接"; }, 1400);
    } catch (error) {
      copyButton.textContent = "请复制地址栏";
      setTimeout(() => { copyButton.textContent = "复制链接"; }, 1800);
    }
  });

  let networkTypeFilter = "all";
  let networkLessonFilter = "all";
  initCaseDirectory();
  initCourseMap();
  const courseGraphApi = renderKnowledgeGraph(courseGraphContainer, courseGraphDetail, knowledge.global, { showLessonMeta: true });

  const networkFilters = document.querySelectorAll(".network-filter");
  networkFilters.forEach(button => {
    button.addEventListener("click", () => {
      networkTypeFilter = button.dataset.networkFilter;
      networkFilters.forEach(item => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      courseGraphApi?.applyFilters(networkTypeFilter, networkLessonFilter);
    });
  });

  const lessonFilters = document.querySelectorAll(".lesson-filter");
  lessonFilters.forEach(button => {
    button.addEventListener("click", () => {
      networkLessonFilter = button.dataset.lessonFilter;
      lessonFilters.forEach(item => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      courseGraphApi?.applyFilters(networkTypeFilter, networkLessonFilter);
    });
  });

  function selectLinkedLesson() {
    const id = window.location.hash.slice(1);
    if (!lessons.some(lesson => lesson.id === id)) return false;
    setActiveLesson(id, false);
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    return true;
  }

  window.addEventListener("hashchange", selectLinkedLesson);
  if (!selectLinkedLesson()) setActiveLesson(lessons[0]?.id, false);
})();
