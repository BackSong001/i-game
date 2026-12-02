"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Crown, Flag, Layers3, Link, QrCode, SkipForward, UsersRound } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { CategoryIcon, EntryForm, Header, Modal } from "@/app/ui";
import { cards, categories } from "@/game/cards";
import { errorText, RequestError, requestRoom } from "@/game/client";
import type { Move, RoomView } from "@/game/state";

function Invite({ code }: { code: string }) {
  const url = window.location.origin + "/r/" + code;
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setManual(true); }
  }
  return <div className="invite">
    <div className="qr"><QRCodeSVG value={url} size={188} level="M" marginSize={4} title="휴대폰 카메라로 스캔할 방 초대 QR" /></div>
    <p className="muted small">초대 코드</p><strong className="room-code">{code}</strong>
    <button className="button secondary compact" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? "링크 복사됨" : "초대 링크 복사"}</button>
    {manual && <label className="field">초대 링크를 길게 눌러 복사하세요<input value={url} readOnly onFocus={(e) => e.currentTarget.select()} /></label>}
  </div>;
}

function Seats({ room }: { room: RoomView }) {
  return <ol className="seats">{room.players.map((name, i) =>
    <li key={i}><span className={"avatar tone-" + (i % 4)} aria-hidden="true">{[...name][0]}</span>
      <span className="seat-name">{name}{room.you === i && <small> 나</small>}</span>
      {i === 0 && <span className="host-tag"><Crown size={15} /> 방장</span>}
    </li>
  )}</ol>;
}

export function RoomScreen({ code }: { code: string }) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"invite" | "end" | null>(null);
  const locked = useRef(false);
  const latest = useRef<RoomView | null>(null);
  const path = "/api/rooms/" + encodeURIComponent(code);

  const accept = useCallback((r: RoomView) => {
    if (r.code !== code || (latest.current && latest.current.revision > r.revision)) return;
    latest.current = r;
    setRoom(r);
    setConnectionError("");
  }, [code]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let fetching = false;
    let stopped = false;
    async function refresh() {
      clearTimeout(timer);
      if (fetching || stopped || document.hidden) return;
      fetching = true;
      try {
        const r = await requestRoom(path, undefined, controller.signal);
        if (!controller.signal.aborted) accept(r);
      } catch (error) {
        if (controller.signal.aborted) return;
        setConnectionError(errorText(error));
        if (error instanceof RequestError && error.status === 404) { setMissing(true); stopped = true; }
      } finally {
        fetching = false;
        if (!controller.signal.aborted && !stopped && latest.current?.phase !== "finished") {
          timer = setTimeout(refresh, 1800);
        }
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => { controller.abort(); clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("online", refresh); };
  }, [path, accept]);

  async function move(action: Move) {
    if (!room || locked.current) return;
    locked.current = true;
    setBusy(true);
    setNotice("");
    try { accept(await requestRoom(path, { action, revision: room.revision })); }
    catch (error) {
      setNotice(errorText(error));
      try { accept(await requestRoom(path)); } catch { /* Visible polling resumes on reconnect. */ }
    } finally {
      locked.current = false; setBusy(false);
    }
  }

  const host = room?.you === 0;
  const member = room && room.you >= 0;
  const active = room?.phase === "drawing" || room?.phase === "answering";
  const mine = room?.turn === room?.you;
  const card = room?.card != null ? cards[room.card] : null;

  return <>
    <Header>{member && active && <button className="help" onClick={() => setModal("invite")}><QrCode size={16} />초대</button>}</Header>
    <main className="shell room-main">
      {missing ? <section className="single-box"><h1>방을 찾을 수 없어요</h1><p>{connectionError}</p><a href="/" className="button primary">홈으로</a></section>
        : !room ? <section className="single-box" role="status"><h1>{connectionError ? "방에 연결하는 중이에요" : "방을 불러오는 중…"}</h1>
            {connectionError && <><p>{connectionError}</p><button className="button secondary" onClick={() => window.location.reload()}>다시 연결</button></>}</section>
        : room.phase === "finished" ? <section className="single-box end-box"><span className="large-symbol"><Flag /></span><h1>오늘의 게임 끝!</h1>
            <p>{member ? `${room.players.length}명이 함께 질문 카드 ${room.drawn}장을 펼쳤어요.` : "이 방의 게임이 끝났어요. 새 방을 만들어 보세요."}</p>
            <a href="/" className="button primary">홈으로 돌아가기</a></section>
        : !member ? <section className="single-box"><span className="large-symbol"><Link /></span><h1>방에 참여하기</h1><p>닉네임을 정하고 모임에 합류하세요.</p>
            <EntryForm mode="join" roomCode={code} onJoin={accept} /></section>
        : room.phase === "lobby" ? <>
          <div className="room-title"><h1>모임 대기실</h1><p>QR을 찍으면 이 방에 함께 들어올 수 있어요.</p></div>
          <div className="lobby-grid">
            <section className="panel"><h2><QrCode />친구 초대</h2><Invite code={code} /></section>
            <section className="panel players-panel"><h2><UsersRound />모인 사람들 <span className="count">{room.players.length}명</span></h2>
              <Seats room={room} /><div className="lobby-start">
                {host ? <><p>{room.players.length < 2 ? "한 명 더 모이면 시작할 수 있어요." : "입장한 순서대로 한 장씩 뽑아요."}</p>
                  <button className="button primary wide" disabled={busy || room.players.length < 2} onClick={() => move("start")}><Layers3 />게임 시작</button></>
                  : <p role="status">방장이 게임을 시작하면 첫 카드가 열려요.</p>}
              </div></section>
          </div>
        </> : <section className="play-area">
          <div aria-live="polite" className="turn-head"><p className="draw-count"><Layers3 size={16} />뽑은 카드 {room.drawn} / {cards.length}</p>
            <h1>{mine ? "내 차례예요" : room.players[room.turn] + "님의 차례"}</h1></div>
          {card ? <article className={"play-card card-face tone-" + categories.indexOf(card.category)} key={room.drawn} aria-live="polite">
            <div className="sample-tag"><CategoryIcon category={card.category} />{card.category}</div>
            <p>{card.text}</p><div className="face-mark" aria-hidden="true"><CategoryIcon category={card.category} size={46} /></div></article>
            : <button className="play-card card-back" onClick={() => move("draw")} disabled={!mine || busy} aria-label={mine ? "질문 카드 뽑기" : "카드를 기다리는 중"}>
              <img src="/talk-deck.webp" alt="" width="240" height="262" /><strong>{mine ? "눌러서 한 장 뽑기" : "카드를 뽑는 중이에요"}</strong></button>}
          <div className="turn-actions">
            {mine && card && <button className="button primary wide" disabled={busy} onClick={() => move("next")}>{room.drawn === cards.length ? "마지막 차례 마치기" : "다음 사람에게"}</button>}
            {mine && <button className="button secondary compact" disabled={busy} onClick={() => move("pass")}><SkipForward />패스</button>}
            {!mine && host && <button className="button secondary compact" disabled={busy} onClick={() => move("pass")}><SkipForward />이 차례 건너뛰기</button>}
            {!mine && !host && <p className="muted">{card ? "이야기를 듣고 함께 대화해 보세요." : "모두의 화면에 같은 카드가 펼쳐져요."}</p>}
          </div>
          <details className="order"><summary>참여 순서 · {room.players.length}명</summary><Seats room={room} /></details>
        </section>}
      {room && !missing && connectionError && <p className="error notice" role="status">{connectionError} 다시 연결하고 있어요.</p>}
      {notice && <p className="error notice" role="alert">{notice}</p>}
      {host && !missing && room?.phase !== "finished" && <button className="text-button end-game" onClick={() => setModal("end")}><Flag size={15} />게임 끝내기</button>}
    </main>
    {modal === "invite" && <Modal title="친구 초대" close={() => setModal(null)}><Invite code={code} /></Modal>}
    {modal === "end" && <Modal title="게임을 끝낼까요?" close={() => setModal(null)}>
      <p className="modal-copy">모두의 화면에서 이번 게임이 끝나요.</p>
      <div className="dialog-buttons"><button className="button secondary" onClick={() => setModal(null)}>계속하기</button>
      <button className="button primary" disabled={busy} onClick={() => { setModal(null); void move("end"); }}>끝내기</button></div></Modal>}
  </>;
}
