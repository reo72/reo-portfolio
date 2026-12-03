"""Optional offline content updater. Python 3.10+, standard library only."""
from pathlib import Path
from html import escape
from urllib.parse import urlsplit, quote
import json,re
ROOT=Path(__file__).resolve().parent.parent

def esc(value): return escape(str(value),quote=True)
def web_url(value):
    if not value: return ''
    p=urlsplit(value)
    if p.scheme not in ('https','http') or not p.netloc: raise ValueError('URLは http(s) の絶対URLを指定してください: '+value)
    return esc(value)
def local_image(value):
    if not value: return ''
    if not value.startswith('assets/') or '..' in Path(value).parts or '\\' in value or not (ROOT/value).is_file(): raise ValueError('画像は assets/ 内の既存ファイルを指定してください')
    return esc(value)
def links(w):
    return '<div class="project-links">'+''.join('<a href="'+web_url(w.get(k,''))+'">'+label+'</a>' for k,label in [('url','作品を見る'),('sourceUrl','ソースを見る')] if w.get(k))+'</div>'
def render(data):
    works=data.get('works',[]); seen=set(); cards=[]; pages={}
    for w in works:
        ident=w['id']
        if not re.fullmatch('[a-z0-9]+(?:-[a-z0-9]+)*',ident) or ident in seen: raise ValueError('idは重複しない半角英数字・ハイフンで指定してください')
        seen.add(ident)
        if w['status'] not in ['公開済み','制作中']: raise ValueError('statusは公開済みまたは制作中')
        thumb=local_image(w['thumbnail']); alt=esc(w['alt'])
        if thumb and not w['alt'].strip(): raise ValueError('作品画像には説明のaltを設定してください')
        image=f'<img src="{thumb}" alt="{alt}" width="840" height="473" loading="lazy">' if thumb else ''
        meta='<dl>'+''.join(f'<dt>{label}</dt><dd>{esc(w[key])}</dd>' for key,label in [('role','担当'),('technologies','使用技術'),('period','制作期間')])+'</dl>'
        detail=w.get('detail','').strip()
        detail_link=f'<a href="works/{ident}/">詳細を見る</a>' if detail else ''
        cards.append(f'<article class="project">{image}<p class="status">{esc(w["category"])} / {esc(w["status"])}</p><h3>{esc(w["title"])}</h3><p>{esc(w["summary"])}</p>{meta}{links(w)}{detail_link}</article>')
        if detail:
            # Prefix relative assets for the nested document. Absolute external URLs remain intact.
            detail_image=image.replace('src="assets/','src="../../assets/')
            pages[ident]=f'''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{esc(w['title'])}｜REO</title><link rel="stylesheet" href="../../assets/style.css"><link rel="icon" href="../../assets/favicon.svg"></head><body><main class="wrap section"><p class="eyebrow">REO / WORKS</p><h1>{esc(w['title'])}</h1><p class="status">{esc(w['status'])}</p><h2>概要</h2><p>{esc(w['summary'])}</p><h2>担当</h2>{meta}<h2>工夫した点</h2><p>{esc(detail).replace(chr(10),'<br>')}</p>{detail_image}<h2>関連リンク</h2>{links(w)}<p><a href="../../index.html#works">一覧に戻る</a></p></main></body></html>'''
    works_html='<div class="projects"><div class="project-grid">'+''.join(cards)+'</div></div>' if cards else '<div class="empty-state"><p>掲載する作品は準備中です。制作についてのご相談は、お問い合わせからお寄せください。</p></div>'
    email=data.get('email','').strip()
    if email and not re.fullmatch(r'[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+',email): raise ValueError('公開メールアドレスを確認してください')
    contact=f'<a class="button" href="mailto:{quote(email,safe="@.+")}">メールで相談する</a><a class="email" href="mailto:{quote(email,safe="@.+")}">{esc(email)}</a><button class="copy-email" type="button" data-copy-email="{esc(email)}" hidden>メールアドレスをコピー</button><p class="copy-status" role="status" aria-live="polite"></p>' if email else '<div class="contact-pending"><strong>お問い合わせ窓口は準備中です。</strong><p>連絡先が決まり次第、こちらに掲載します。</p></div>'
    socials='<div class="social-links">'+''.join(f'<a href="{web_url(s["url"])}">{esc(s["label"])}</a>' for s in data.get('socials',[]) if s.get('url'))+'</div>'
    return {'WORKS':works_html,'CONTACT':contact,'SOCIAL':socials},pages

def main():
    data=json.loads((ROOT/'content.json').read_text(encoding='utf-8'))
    sections,pages=render(data)
    html=(ROOT/'index.html').read_text(encoding='utf-8')
    for key,value in sections.items():
        html,n=re.subn(f'<!-- {key}_START -->.*?<!-- {key}_END -->',lambda _:f'<!-- {key}_START -->{value}<!-- {key}_END -->',html,flags=re.S)
        if n!=1: raise ValueError('HTML内の更新マーカーを確認してください: '+key)
    (ROOT/'index.html').write_text(html,encoding='utf-8')
    for ident,body in pages.items():
        path=ROOT/'works'/ident/'index.html';path.parent.mkdir(parents=True,exist_ok=True);path.write_text(body,encoding='utf-8')
    print(f'更新しました: 実績 {len(data.get("works",[]))} 件 / 詳細 {len(pages)} ページ')
    print('取り下げた作品の古い詳細フォルダは自動削除しません。公開先からも手動で除いてください。')
if __name__=='__main__': main()
