// The Daily Slog — public comments via Supabase REST (no SDK needed).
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

  try {
    var saved = localStorage.getItem("slog-comment-name");
    if (saved) nameInput.value = saved;
  } catch (e) {}

  function headers(extra) {
    var h = { apikey: SUPABASE_ANON_KEY };
    for (var k in extra) h[k] = extra[k];
    return h;
  }

  function render(c) {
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
    item.appendChild(head); item.appendChild(body);
    return item;
  }

  function load() {
    var url = SUPABASE_URL + "/rest/v1/comments?issue=eq." + encodeURIComponent(issue) +
      "&select=name,body,created_at&order=created_at.asc";
    return fetch(url, { headers: headers() })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (rows) {
        list.innerHTML = "";
        if (!rows.length) {
          status.textContent = "No comments yet — be the first.";
        } else {
          status.textContent = "";
          rows.forEach(function (c) { list.appendChild(render(c)); });
        }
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
    fetch(SUPABASE_URL + "/rest/v1/comments", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify({ issue: issue, name: name, body: body })
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      try { localStorage.setItem("slog-comment-name", name); } catch (e) {}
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
