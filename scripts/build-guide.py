#!/usr/bin/env python3
"""Build a phone-sized PDF from the catalog's maintained HTML guide."""
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import argparse
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

class Guide(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections = []
        self.section = None
        self.capture = None
        self.buf = []
    def handle_starttag(self, tag, attrs):
        if tag == "details":
            self.section = {"title": "", "body":[]}
        elif self.section is not None and tag in {"summary","p"}:
            self.capture = tag
            self.buf = []
        elif self.capture == "p" and tag == "a":
            href = dict(attrs).get("href", "")
            if href.startswith("https://mckenzieseeds.com/"):
                self.buf.append('<link href="' + escape(href, quote=True) + '">')
        if self.capture == "p" and tag == "br":
            self.buf.append("<br/>")
    def handle_data(self, data):
        if self.capture:
            self.buf.append(escape(data))
    def handle_endtag(self, tag):
        if self.capture == "p" and tag == "a" and self.buf and any(x.startswith("<link ") for x in self.buf):
            self.buf.append("</link>")
        if tag == self.capture and self.section is not None:
            text = "".join(self.buf).strip()
            if tag == "summary":
                self.section["title"] = text
            elif text:
                self.section["body"].append(text)
            self.capture = None
        if tag == "details" and self.section:
            self.sections.append(self.section)
            self.section = None

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--source", type=Path, default=Path("site/docs.html"))
    cli.add_argument("--output", type=Path, default=Path("material-seeds-guide.pdf"))
    args=cli.parse_args()
    guide=Guide()
    guide.feed(args.source.read_text())
    if len(guide.sections)<5 or not all(s["title"] and s["body"] for s in guide.sections):
        raise SystemExit("Incomplete documentation source")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    w,h=320,580
    pdf=canvas.Canvas(str(args.output), pagesize=(w,h), invariant=True)
    pdf.setTitle("Material Seeds: Growing Guide")
    dark=colors.HexColor("#192a20");muted=colors.HexColor("#3d5848");green=colors.HexColor("#245947")
    pale=colors.HexColor("#edf1e8");lime=colors.HexColor("#d2e99e")
    title=ParagraphStyle("title",fontName="Helvetica-Bold",fontSize=23,leading=26,textColor=dark)
    body=ParagraphStyle("body",fontName="Helvetica",fontSize=12.8,leading=18.5,textColor=dark,alignment=TA_LEFT)
    toc=ParagraphStyle("toc",fontName="Helvetica-Bold",fontSize=12,leading=15,textColor=green)
    def block(value,style,y,x=23,width=w-46):
        p=Paragraph(value,style)
        _,height=p.wrap(width,h)
        p.drawOn(pdf,x,y-height)
        return y-height
    def page(label,number):
        pdf.setFillColor(pale);pdf.rect(0,0,w,h,fill=1,stroke=0)
        pdf.setFillColor(green);pdf.rect(0,h-49,w,49,fill=1,stroke=0)
        pdf.setFillColor(lime);pdf.setFont("Helvetica-Bold",10);pdf.drawString(23,h-30,label)
        pdf.setFillColor(muted);pdf.setFont("Helvetica",9)
        pdf.drawString(23,20,"Material Seeds  |  Growing guide")
        pdf.drawRightString(w-23,20,str(number))
    pdf.bookmarkPage("contents")
    pdf.addOutlineEntry("Contents","contents")
    page("FIELD GUIDE / CONTENTS",1)
    y=block("Plan what to grow.",title,499)
    y=block("An independent guide to finding, comparing and saving McKenzie Seeds listings.",body,y-12)-22
    for i,section in enumerate(guide.sections,1):
        y=block(f'<link href="#guide-{i}">{i:02d} &nbsp; {section["title"]}</link>',toc,y)-14
    y=block('<link href="https://ding-ding-projects.github.io/material-seeds/">Open the live catalog</link>',toc,y-5)
    if y<55: raise SystemExit("Guide contents exceed page dimensions")
    pdf.showPage()
    for i,section in enumerate(guide.sections,1):
        pdf.bookmarkPage(f"guide-{i}")
        pdf.addOutlineEntry(section["title"],f"guide-{i}")
        page(f"FIELD GUIDE / {i:02d}",i+1)
        y=block(section["title"],title,492)-20
        for para in section["body"]:
            y=block(para,body,y)-13
        if y<70: raise SystemExit(f"Guide chapter {i} exceeds page dimensions")
        block('<link href="#contents">Return to contents</link>',toc,65)
        pdf.showPage()
    pdf.save()
if __name__=="__main__":
    main()
