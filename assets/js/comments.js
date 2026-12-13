// The Daily Slog — public comments via Supabase REST (no SDK needed).
// Threaded: replies nest one level under their parent comment.
(function () {
  var SUPABASE_URL = "https://qugetqbdmitqfoxtblkr.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_5zUER1vE37Kf508F0RFcKQ_rhjo_0WK"; // publishable key, safe to publish

  var section = document.querySelector("[data-comments]");
  if (!section) return;
  var issue = section.getAttribute("data-comments");
  section.hidden = false;

  var list = section.querySelector(".comments-list");
  var status = section.querySelector(".comments-status");
  var form = section.querySelector(".comments-form");
  var nameInput = form.querySelector("[name=name]");
  var bodyInput = form.querySelector("[name=body]");
  var button = form.querySelector("button[type=submit]");

  function savedName() {
    try { return localStorage.getItem("slog-comment-name") || ""; } catch (e) { return ""; }
  }
  if (savedName()) nameInput.value = savedName();

  function headers(extra) {
    var h = { apikey: SUPABASE_ANON_KEY };
    for (var k in extra) h[k] = extra[k];
    return h;
  }

  function post(name, body, parentId) {
    var payload = { issue: issue, name: name, body: body };
    if (parentId) payload.parent_id = parentId;
    return fetch(SUPABASE_URL + "/rest/v1/comments", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      try { localStorage.setItem("slog-comment-name", name); } catch (e) {}
    });
  }

  function replyForm(parentId, prefill) {
    var f = document.createElement("form");
    f.className = "comments-form reply-form";
    var name = document.createElement("input");
    name.type = "text"; name.name = "name"; name.maxLength = 60;
    name.placeholder = "Your name"; name.required = true;
    name.value = savedName();
    var body = document.createElement("textarea");
    body.name = "body"; body.maxLength = 2000;
    body.placeholder = "Write a reply…"; body.required = true;
    if (prefill) body.value = prefill;
    var honeypot = document.createElement("input");
    honeypot.type = "text"; honeypot.name = "website";
    honeypot.className = "comments-honeypot";
    honeypot.tabIndex = -1; honeypot.autocomplete = "off";
    var row = document.createElement("div");
    row.className = "reply-form-row";
    var submit = document.createElement("button");
    submit.type = "submit"; submit.textContent = "Post reply";
    var cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "reply-cancel";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", function () { f.remove(); });
    row.appendChild(submit); row.appendChild(cancel);
    f.appendChild(name); f.appendChild(body); f.appendChild(honeypot); f.appendChild(row);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (honeypot.value) return; // honeypot
      var n = name.value.trim().slice(0, 60);
      var b = body.value.trim().slice(0, 2000);
      if (!n || !b) return;
      submit.disabled = true; submit.textContent = "Posting…";
      post(n, b, parentId).then(load).catch(function () {
        submit.disabled = false; submit.textContent = "Try again";
      });
    });
    return f;
  }

  function render(c, topId) {
    var item = document.createElement("div");
    item.className = "comment";
    var head = document.createElement("p");
    head.className = "comment-head";
    var who = document.createElement("strong");
    who.textContent = c.name; // textContent: never interpret comment HTML
    var when = document.createElement("span");
    when.textContent = " · " + new Date(c.created_at).toLocaleDateString(undefined, {
      month: "short", day: "numeric", year: "numeric"
    });
    head.appendChild(who); head.appendChild(when);
    var body = document.createElement("p");
    body.className = "comment-body";
    body.textContent = c.body;
    var replyBtn = document.createElement("button");
    replyBtn.type = "button";
    replyBtn.className = "reply-button";
    replyBtn.textContent = "Reply";
    replyBtn.addEventListener("click", function () {
      var existing = item.querySelector(":scope > .reply-form");
      if (existing) { existing.remove(); return; }
      // Replies to a reply join the same thread, addressed with @name.
      var prefill = topId !== c.id ? "@" + c.name + " " : "";
      var f = replyForm(topId, prefill);
      item.appendChild(f);
      f.querySelector("[name=body]").focus();
    });
    item.appendChild(head); item.appendChild(body); item.appendChild(replyBtn);
    return item;
  }

  function load() {
    var url = SUPABASE_URL + "/rest/v1/comments?issue=eq." + encodeURIComponent(issue) +
      "&select=id,name,body,created_at,parent_id&order=created_at.asc";
    return fetch(url, { headers: headers() })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (rows) {
        list.innerHTML = "";
        var topLevel = rows.filter(function (c) { return !c.parent_id; });
        if (!topLevel.length) {
          status.textContent = "No comments yet — be the first.";
          return;
        }
        status.textContent = "";
        var replies = {};
        rows.forEach(function (c) {
          if (c.parent_id) (replies[c.parent_id] = replies[c.parent_id] || []).push(c);
        });
        topLevel.forEach(function (c) {
          var thread = document.createElement("div");
          thread.className = "comment-thread";
          thread.appendChild(render(c, c.id));
          var kids = replies[c.id] || [];
          if (kids.length) {
            var box = document.createElement("div");
            box.className = "comment-replies";
            kids.forEach(function (k) { box.appendChild(render(k, c.id)); });
            thread.appendChild(box);
          }
          list.appendChild(thread);
        });
      })
      .catch(function () { status.textContent = "Comments couldn't load just now."; });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (form.querySelector("[name=website]").value) return; // honeypot
    var name = nameInput.value.trim().slice(0, 60);
    var body = bodyInput.value.trim().slice(0, 2000);
    if (!name || !body) return;
    button.disabled = true; button.textContent = "Posting…";
    post(name, body, null).then(function () {
      bodyInput.value = "";
      return load();
    }).then(function () {
      button.disabled = false; button.textContent = "Post comment";
    }).catch(function () {
      button.disabled = false; button.textContent = "Try again";
    });
  });

  load();
})();
