"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BookOpen, CircleHelp, Clover, Flower2, Heart, Layers3, MessageCircle, QrCode, Sparkles, UsersRound, X } from "lucide-react";
import { categories, type Category } from "@/game/cards";
import { errorText, requestRoom } from "@/game/client";
import type { RoomView } from "@/game/state";

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="modal" aria-labelledby={id} onCancel={close}
    onClick={(e) => { if (e.target === e.currentTarget) {
      const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    } }}>
    <header className="modal-head"><h2 id={id}>{title}</h2><button type="button" className="icon-button" aria-label="닫기" onClick={close}><X /></button></header>
    {children}
  </dialog>;
}

export function Header({ children }: { children?: ReactNode }) {
  const [help, setHelp] = useState(false);
  return <>
    <header className="topbar"><div className="shell topbar-inner">
      <a className="brand" href="/" aria-label="아이게임 홈"><img src="/favicon.svg" width="41" height="41" alt="" /><b>I GAME</b><span>아이게임</span></a>
      <div className="nav-actions">{children}<button className="help" onClick={() => setHelp(true)}><CircleHelp size={17} />게임 방법</button></div>
    </div></header>
    {help && <Modal title="게임 방법" close={() => setHelp(false)}>
      <ol className="rules">
        <li><QrCode /><div><strong>QR로 한 방에 모여요</strong><p>한 명이 방을 만들고, 나머지는 QR을 찍거나 초대 코드를 입력해요. 두 명부터 시작할 수 있어요.</p></div></li>
        <li><Layers3 /><div><strong>내 차례에 한 장 뽑아요</strong><p>입장한 순서대로 돌아가요. 카드를 누르면 모두의 화면에 같은 질문이 펼쳐져요.</p></div></li>
        <li><MessageCircle /><div><strong>말로 답하고 차례를 넘겨요</strong><p>다 같이 이야기를 더 나눠도 좋아요. 대답이 어렵다면 패스를 눌러요.</p></div></li>
      </ol><button className="button primary wide" onClick={() => setHelp(false)}>알겠어요</button>
    </Modal>}
  </>;
}

export function CategoryIcon({ category, size = 19 }: { category: Category; size?: number }) {
  const Icon = [Flower2, Clover, Sparkles, Heart][categories.indexOf(category)] ?? BookOpen;
  return <Icon size={size} aria-hidden="true" />;
}

export function EntryForm({ mode, roomCode, onJoin }: { mode: "create" | "join"; roomCode?: string; onJoin?: (r: RoomView) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState(roomCode ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const id = useId();
  const isJoin = mode === "join";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    if (!name.trim()) { setError("닉네임을 입력해 주세요."); return; }
    const invite = code.trim().toUpperCase();
    if (isJoin && !/^[A-HJ-NP-Z2-9]{8}$/.test(invite)) { setError("초대 코드 8자리를 확인해 주세요."); return; }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const room = await requestRoom(isJoin ? "/api/rooms/" + invite : "/api/rooms", isJoin ? { action: "join", name } : { name });
      if (onJoin) onJoin(room);
      else window.location.assign("/r/" + room.code);
    } catch (err) {
      setError(errorText(err));
    } finally { lock.current = false; setBusy(false); }
  }
  return <form className="entry-form" onSubmit={submit}>
    {isJoin && !roomCode && <div className="field"><label htmlFor={id + "-code"}>초대 코드</label>
      <input id={id + "-code"} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" placeholder="8자리 코드" maxLength={8} required spellCheck={false} /></div>}
    <div className="field"><label htmlFor={id + "-name"}>닉네임</label>
      <input id={id + "-name"} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={32} placeholder="이 방에서 불릴 이름" required /></div>
    {error && <p role="alert" className="error">{error}</p>}
    <button type="submit" disabled={busy} className="button primary wide">{isJoin ? <UsersRound /> : <Layers3 />}{busy ? "연결 중…" : isJoin ? "방에 참여하기" : "방 만들기"}</button>
  </form>;
}
