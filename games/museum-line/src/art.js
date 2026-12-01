/* Treasure thumbnails: an original icon per kind of treasure, or a real image when the
   data carries one (treasure.image as a data URI or relative file, with treasure.credit). */
(function (root) {
  'use strict';
  var P = {
    painting: '<rect x="3" y="4" width="18" height="16" rx="1"/><rect x="6" y="7" width="12" height="10"/><path d="M6 15l3.5-4 3 3 2-2 3.5 4"/><circle cx="15" cy="10" r="1"/>',
    photo: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 6l1.5-2.5h5L16 6"/><circle cx="12" cy="12.5" r="3.5"/>',
    sculpture: '<path d="M6 21h12M8 21v-3h8v3"/><path d="M12 18v-3"/><path d="M9 15c-1.5-2-1.5-4 0-5.5C8 7 9.5 4 12 4s4 3 3 5.5c1.5 1.5 1.5 3.5 0 5.5z"/>',
    textile: '<path d="M4 4h16v13l-2.5 3-2.5-3-3 3-3-3-2.5 3L4 17z"/><path d="M4 9h16M9 4v13M15 4v13"/>',
    building: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M9 11h1.5M13.5 11H15"/>',
    room: '<path d="M4 20V5h16v15"/><path d="M2 20h20"/><rect x="7" y="8" width="4" height="4"/><path d="M14 20v-8h4v8M16.7 16h.01"/>',
    ship: '<path d="M3 16h18l-2.5 4h-13z"/><path d="M12 16V3M12 4l6 9h-6M12 6l-5 7h5"/>',
    aircraft: '<path d="M12 2c1 0 1.5 1.5 1.5 3v4l7.5 5v2l-7.5-2.5V18l2.5 2v1.5L12 20.5 8 21.5V20l2.5-2v-4.5L3 16v-2l7.5-5V5c0-1.5.5-3 1.5-3z"/>',
    spacecraft: '<path d="M12 2c3 3 4 7 4 11l-1.5 4h-5L8 13c0-4 1-8 4-11z"/><circle cx="12" cy="9" r="1.8"/><path d="M8 13l-3 4 3.5.5M16 13l3 4-3.5.5M10.5 20l1.5 2 1.5-2"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 3v8M15 3v8"/><path d="M8.5 14h.01M15.5 14h.01M8 17l-2.5 4M16 17l2.5 4"/>',
    animal: '<path d="M3 13c2-5 7-7 12-5 2 .8 3.5 2.5 6 2-1 2-2.5 3-4.5 3.5C14 16 8 17 3 13z"/><path d="M3 13l-1-3M3 13l-1 3M16 10.5h.01"/><path d="M9 8.5c.5-1.5 1.5-2.5 3-3"/>',
    fossil: '<path d="M4 20c0-6 3-10 8-10 3 0 5-2 5-5"/><path d="M17 5c2 0 3.5 1.5 3.5 3.5S19 12 17 12c-2 0-3-1-5-1"/><path d="M8 13l-1.5-2.5M10.5 11.5L10 8.5M13.5 11l.5-3M6 16l-2.5-1.5M18.5 7.5h.01"/>',
    gem: '<path d="M6 4h12l4 5-10 11L2 9z"/><path d="M2 9h20M9 4l-2 5 5 11 5-11-2-5"/>',
    light: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/><path d="M12 8v4"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/><path d="M10.5 9.5l4 2.5-4 2.5z"/>',
    instrument: '<path d="M2 11v3M2 12.5h9"/><path d="M11 10.5h5c3 0 5-1.5 6-3.5v11c-1-2-3-3.5-6-3.5h-5z"/><path d="M12.5 10.5V8M15 10.5V8M17.5 10.2V8"/>',
    puppet: '<circle cx="12" cy="8" r="4.5"/><path d="M10.2 7.5h.01M13.8 7.5h.01M10 10c1.2 1 2.8 1 4 0"/><path d="M7.5 21v-4c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5v4M7.5 16L4 13M16.5 16L20 13"/>',
    furniture: '<path d="M7 12V5c0-1 1-2 2-2h6c1 0 2 1 2 2v7"/><path d="M5 12h14v4H5zM6 16v5M18 16v5M5 12V9.5M19 12V9.5"/>',
    garden: '<path d="M12 21V11"/><path d="M12 11c0-4-2.5-6.5-6-7 0 4 2 7 6 7zM12 14c0-3.5 2.5-5.5 6-6 0 3.5-2 6-6 6z"/><path d="M5 21h14"/>',
    map: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.5 4.5 5.5 4.5 9s-1.5 6.5-4.5 9c-3-2.5-4.5-5.5-4.5-9S9 5.5 12 3z"/>',
    document: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
    object: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>'
  };
  var index = null;
  function build() {
    index = {};
    var d = root.GAME_DATA || { museums: [] };
    d.museums.forEach(function (m) {
      m.treasures.forEach(function (t) {
        index[m.code + '|' + t.name] = t; index[m.name + '|' + t.name] = t;
      });
    });
  }
  function find(museum, name) { if (!index) { build(); } return index[museum + '|' + name] || null; }

  // Returns a DOM node: a real image when one is supplied, otherwise the icon for its kind.
  function thumb(museum, name, extraClass) {
    var t = find(museum, name) || {};
    var box = document.createElement('span');
    box.className = 'tart' + (extraClass ? ' ' + extraClass : '');
    if (t.image) {
      var img = document.createElement('img');
      img.src = t.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.onerror = function () { box.classList.remove('tart--img'); box.innerHTML = svg(t.kind); };
      box.classList.add('tart--img'); box.appendChild(img);
    } else {
      box.innerHTML = svg(t.kind);
    }
    box.setAttribute('aria-hidden', 'true');
    return box;
  }
  function svg(kind) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
      (P[kind] || P.object) + '</svg>';
  }
  function credit(museum, name) { var t = find(museum, name); return t && t.image && t.credit ? t.credit : ''; }
  root.TreasureArt = { thumb: thumb, credit: credit, kinds: Object.keys(P) };
})(typeof window !== 'undefined' ? window : this);
