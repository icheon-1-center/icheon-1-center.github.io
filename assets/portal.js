/* ============================================================
   이천1물류센터 현장 안내 포털 — 하위 페이지 공용 스크립트
   (토스트 · 클립보드 복사 · 라이트박스: 탭 확대/핀치 줌/드래그/좌우 이동)
   ============================================================ */
(function(){
  "use strict";

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg){
    var t = document.getElementById("toast");
    if(!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove("show"); }, 2400);
  }

  /* ---------- 클립보드 ---------- */
  function legacyCopy(text){
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try{ document.execCommand("copy"); }catch(e){}
    document.body.removeChild(ta);
  }
  function copyText(text){
    if(navigator.clipboard && window.isSecureContext){
      return navigator.clipboard.writeText(text).catch(function(){ legacyCopy(text); });
    }
    legacyCopy(text);
    return Promise.resolve();
  }

  /* ---------- 라이트박스 ---------- */
  var lb, lbStage, lbImg, lbCap, lbPrev, lbNext, lbClose;
  var items = [], idx = 0;
  var S = { scale:1, tx:0, ty:0, pointers:new Map(), pinching:false,
            startDist:0, startScale:1, startTx:0, startTy:0, startMidX:0, startMidY:0,
            startX:0, startY:0, downX:0, downY:0, moved:false, lastTap:0 };
  var MIN = 1, MAX = 6;

  function dist(a,b){ return Math.hypot(a.x-b.x, a.y-b.y); }
  function mid(a,b){ return { x:(a.x+b.x)/2, y:(a.y+b.y)/2 }; }

  function clamp(){
    var s = S.scale;
    if(s <= 1.01){ S.tx = 0; S.ty = 0; return; }
    var rect = lbImg.getBoundingClientRect();
    var baseW = rect.width / s, baseH = rect.height / s;
    var maxTx = Math.max(0, (baseW * s - lbStage.clientWidth) / 2 + 48);
    var maxTy = Math.max(0, (baseH * s - lbStage.clientHeight) / 2 + 48);
    S.tx = Math.min(maxTx, Math.max(-maxTx, S.tx));
    S.ty = Math.min(maxTy, Math.max(-maxTy, S.ty));
  }
  function apply(){
    clamp();
    lbImg.style.transform = "translate(" + S.tx + "px, " + S.ty + "px) scale(" + S.scale + ")";
    lbStage.classList.toggle("zoomed", S.scale > 1.01);
  }
  function setScale(next){
    next = Math.min(MAX, Math.max(MIN, next));
    if(next <= 1.01){ next = 1; S.tx = 0; S.ty = 0; }
    S.scale = next;
    apply();
  }
  function show(i){
    idx = (i + items.length) % items.length;
    var it = items[idx];
    S.scale = 1; S.tx = 0; S.ty = 0; S.pointers.clear(); S.pinching = false;
    lbImg.style.transform = "";
    lbImg.src = it.src;
    lbImg.alt = it.caption || "";
    lbCap.textContent = (items.length > 1 ? (idx + 1) + " / " + items.length + " · " : "") + (it.caption || "");
    if(lbPrev) lbPrev.hidden = items.length < 2;
    if(lbNext) lbNext.hidden = items.length < 2;
  }
  function open(list, startIndex){
    items = list || [];
    if(!items.length) return;
    if(!lb) return;
    show(startIndex || 0);
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    if(lbClose) lbClose.focus({ preventScroll:true });
  }
  function hide(){
    if(!lb) return;
    lb.hidden = true;
    lbImg.removeAttribute("src");
    document.body.style.overflow = "";
  }

  function initLightbox(){
    lb = document.getElementById("lightbox");
    if(!lb) return;
    lbStage = document.getElementById("lbStage");
    lbImg = document.getElementById("lbImg");
    lbCap = document.getElementById("lbCaption");
    lbPrev = document.getElementById("lbPrev");
    lbNext = document.getElementById("lbNext");
    lbClose = document.getElementById("lbClose");
    var zIn = document.getElementById("lbZoomIn");
    var zOut = document.getElementById("lbZoomOut");

    if(lbClose) lbClose.addEventListener("click", hide);
    if(zIn) zIn.addEventListener("click", function(){ setScale(S.scale * 1.4); });
    if(zOut) zOut.addEventListener("click", function(){ setScale(S.scale / 1.4); });
    if(lbPrev) lbPrev.addEventListener("click", function(e){ e.stopPropagation(); show(idx - 1); });
    if(lbNext) lbNext.addEventListener("click", function(e){ e.stopPropagation(); show(idx + 1); });

    document.addEventListener("keydown", function(e){
      if(lb.hidden) return;
      if(e.key === "Escape"){ hide(); return; }
      if(e.key === "ArrowLeft"){ show(idx - 1); return; }
      if(e.key === "ArrowRight"){ show(idx + 1); return; }
      if(e.key === "+" || e.key === "="){ setScale(S.scale * 1.3); }
      if(e.key === "-"){ setScale(S.scale / 1.3); }
      if(e.key === "0"){ setScale(1); }
    });

    lbStage.addEventListener("pointerdown", function(e){
      if(lb.hidden) return;
      // 좌우 이동 버튼은 라이트박스 탭(배경 닫기)으로 처리하지 않음
      if(e.target && e.target.closest && e.target.closest(".lb-nav")) return;
      try{ lbStage.setPointerCapture(e.pointerId); }catch(err){}
      S.pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
      S.moved = false; S.downX = e.clientX; S.downY = e.clientY;
      if(S.pointers.size === 2){
        var pts = Array.from(S.pointers.values());
        S.pinching = true;
        S.startDist = dist(pts[0], pts[1]) || 1;
        S.startScale = S.scale; S.startTx = S.tx; S.startTy = S.ty;
        var m = mid(pts[0], pts[1]);
        S.startMidX = m.x; S.startMidY = m.y;
        lbStage.classList.add("pinching");
      } else if(S.pointers.size === 1){
        S.startTx = S.tx; S.startTy = S.ty;
        S.startX = e.clientX; S.startY = e.clientY;
        if(S.scale > 1.01) lbStage.classList.add("dragging");
      }
    });

    lbStage.addEventListener("pointermove", function(e){
      if(lb.hidden || !S.pointers.has(e.pointerId)) return;
      S.pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
      if(Math.abs(e.clientX - S.downX) + Math.abs(e.clientY - S.downY) > 6) S.moved = true;
      if(S.pointers.size === 2 && S.pinching){
        var pts = Array.from(S.pointers.values());
        var d = dist(pts[0], pts[1]);
        var next = Math.min(MAX, Math.max(MIN, S.startScale * (d / S.startDist)));
        var m = mid(pts[0], pts[1]);
        S.scale = next;
        S.tx = S.startTx + (m.x - S.startMidX);
        S.ty = S.startTy + (m.y - S.startMidY);
        apply();
      } else if(S.pointers.size === 1 && S.scale > 1.01){
        S.tx = S.startTx + (e.clientX - S.startX);
        S.ty = S.startTy + (e.clientY - S.startY);
        apply();
      }
    });

    function endPointer(e){
      if(!S.pointers.has(e.pointerId)) return;
      S.pointers.delete(e.pointerId);
      if(S.pointers.size < 2){ S.pinching = false; lbStage.classList.remove("pinching"); }
      if(S.pointers.size === 1){
        var p = Array.from(S.pointers.values())[0];
        S.startTx = S.tx; S.startTy = S.ty; S.startX = p.x; S.startY = p.y;
      }
      if(S.pointers.size === 0){
        lbStage.classList.remove("dragging");
        if(!S.moved && e.type === "pointerup"){
          if(e.target === lbStage){ hide(); return; }
          var now = Date.now();
          if(e.target === lbImg && now - S.lastTap < 320){
            setScale(S.scale > 1.01 ? 1 : 2.6);
            S.lastTap = 0;
          } else {
            S.lastTap = now;
          }
        }
      }
    }
    lbStage.addEventListener("pointerup", endPointer);
    lbStage.addEventListener("pointercancel", endPointer);

    lbStage.addEventListener("wheel", function(e){
      if(lb.hidden) return;
      e.preventDefault();
      var f = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      S.scale = Math.min(MAX, Math.max(MIN, S.scale * f));
      if(S.scale <= 1.01){ S.scale = 1; S.tx = 0; S.ty = 0; }
      apply();
    }, { passive:false });

    lbStage.addEventListener("dblclick", function(e){
      e.preventDefault();
      setScale(S.scale > 1.01 ? 1 : 2.6);
    });
  }

  /* ---------- 문서 클릭 위임: data-copy-text ---------- */
  document.addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("[data-copy-text]") : null;
    if(b){
      copyText(b.dataset.copyText).then(function(){ toast(b.dataset.copyToast || "복사했습니다."); });
    }
  });

  document.addEventListener("DOMContentLoaded", initLightbox);

  window.Portal = {
    toast: toast,
    copyText: copyText,
    lightbox: { open: open, hide: hide, show: show }
  };
})();
