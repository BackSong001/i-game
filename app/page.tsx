"use client";

import { useState } from "react";
import { GalleryVerticalEnd, Layers3, QrCode, Shuffle, Sparkle, UsersRound } from "lucide-react";
import { cards, categories } from "@/game/cards";
import { CategoryIcon, EntryForm, Header, Modal } from "./ui";

export default function Home() {
  const [entry, setEntry] = useState<"create" | "join" | null>(null);
  const [previews, setPreviews] = useState([0, 24, 36]);

  function shuffle() {
    const available = cards.map((card, id) => ({ ...card, id })).filter((c) => !previews.includes(c.id));
    const next: number[] = [];
    while (next.length < 3) {
      const choices = available.filter((c) => !next.some((id) => cards[id].category === c.category));
      next.push(choices[Math.floor(Math.random() * choices.length)].id);
    }
    setPreviews(next);
  }

  return <>
    <Header />
    <main className="shell home">
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <h1 id="home-title">어색할 땐,<br />카드 한 장<span className="title-dot">.</span></h1>
          <p className="hero-description">처음 만난 우리를 위한 스몰토크 카드게임.<br />질문을 뽑고, 떠오르는 이야기를 들려주세요.</p>
          <div className="hero-actions"><button className="button primary" onClick={() => setEntry("create")}><Layers3 />방 만들기</button>
            <button className="button secondary" onClick={() => setEntry("join")}><QrCode />코드로 참여</button></div>
          <div className="game-facts"><span><UsersRound />2명부터</span><i /><span><GalleryVerticalEnd />질문 카드 48장</span></div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <span className="table-ring" />
          <Sparkle className="twinkle twinkle-a" /><Sparkle className="twinkle twinkle-b" /><Sparkle className="twinkle twinkle-c" />
          <img src="/talk-deck.webp" alt="" width="1050" height="1149" fetchPriority="high" />
        </div>
      </section>
      <section className="preview" aria-labelledby="preview-title">
        <div className="preview-head"><h2 id="preview-title">질문 미리보기</h2><button className="reshuffle" onClick={shuffle}><Shuffle size={16} />다른 질문 보기</button></div>
        <div className="samples" aria-live="polite">
          {previews.map((id) => {
            const c = cards[id];
            return <article key={id} className={"sample tone-" + categories.indexOf(c.category)}>
              <div className="sample-tag"><CategoryIcon category={c.category} />{c.category}</div>
              <p>{c.text}</p><div className="sample-suit" aria-hidden="true"><CategoryIcon category={c.category} size={80} /></div>
            </article>;
          })}
        </div>
      </section>
    </main>
    {entry && <Modal title={entry === "create" ? "새 방 만들기" : "코드로 참여"} close={() => setEntry(null)}>
      <p className="modal-copy">{entry === "create" ? "방을 만들면 친구들을 초대할 QR이 생겨요." : "친구가 알려 준 방의 초대 코드를 입력해 주세요."}</p>
      <EntryForm mode={entry} />
    </Modal>}
  </>;
}
