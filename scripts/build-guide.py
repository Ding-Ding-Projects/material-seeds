"""Render the catalog's HTML guide as a phone-sized, linked PDF."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

class Guide(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts=[]
        self.active=False
        self.capture=None
        self.bits=[]
    def handle_starttag(self, tag, attrs):
        if tag=="main":
            self.active=True
        if tag=="details" and self.active:
            self.parts.append(["", []])
        if self.active and self.parts and tag in ("summary","p"):
            self.capture=tag
            self.bits=[]
    def handle_data(self,d):
        if self.capture:
            self.bits.append(d)
    def handle_endtag(self,tag):
        if tag==self.capture:
            value=" ".join("".join(self.bits).split())
            if tag=="summary":
                self.parts[-1][0]=value
            elif value:
                self.parts[-1][1].append(value)
            self.capture=None
        if tag=="main":
            self.active=False

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--input",type=Path,default=Path("site/docs.html"))
    ap.add_argument("--output",type=Path,default=Path("release/Material-Seeds-Guide.pdf"))
    a=ap.parse_args()
    parser=Guide()
    parser.feed(a.input.read_text(encoding="utf-8"))
    sections=[(h,p) for h,p in parser.parts if h and p]
    if not sections: raise ValueError("The HTML guide is missing sections.")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    fonts=Path("/usr/share/fonts/truetype/dejavu")
    pdfmetrics.registerFont(TTFont("SeedSans",str(fonts/"DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("SeedSans-Bold",str(fonts/"DejaVuSans-Bold.ttf")))
    w,h=330,570
    c=Canvas(str(a.output),pagesize=(w,h),pageCompression=1)
    c.setTitle("Material Seeds: Pocket Guide")
    c.setAuthor("Material Seeds")
    dark=colors.HexColor("#172820")
    green=colors.HexColor("#286148")
    muted=colors.HexColor("#4c6154")
    heading=ParagraphStyle("headline",fontName="SeedSans-Bold",fontSize=24,leading=27,textColor=dark)
    body=ParagraphStyle("body",fontName="SeedSans",fontSize=12.5,leading=18,textColor=dark)
    def paint(v,style,x,y,width=w-52):
        block=Paragraph(escape(v),style)
        _,bh=block.wrap(width,1000)
        block.drawOn(c,x,y-bh)
        return y-bh
    def page(num,title):
        c.setFillColor(colors.HexColor("#f2f5ec"));c.rect(0,0,w,h,fill=1,stroke=0)
        c.setFillColor(dark);c.rect(0,h-66,w,66,fill=1,stroke=0)
        c.setFillColor(colors.HexColor("#d2e9a2"));c.setFont("SeedSans-Bold",11);c.drawString(26,h-39,"MATERIAL SEEDS    /    POCKET GUIDE")
        y=paint(title,heading,26,h-92)
        c.setStrokeColor(colors.HexColor("#d4ddd1"));c.line(26,43,w-26,43)
        c.setFillColor(muted);c.setFont("SeedSans",10);c.drawRightString(w-26,27,str(num))
        return y
    c.bookmarkPage("contents");c.addOutlineEntry("Contents","contents")
    y=page(1,"Plan what to grow")
    y=paint("A compact guide to the catalog, cabinet fit, and comparing seed packets. Tap a section to jump there.",body,26,y-14)-17
    for number,(title,_) in enumerate(sections,1):
        c.setFillColor(green);c.setFont("SeedSans-Bold",11);c.drawString(26,y-10,f"{number:02}")
        bot=paint(title,body,55,y,w-82)
        c.linkRect("",f"section{number}",(23,bot-5,w-23,y+3),relative=0,thickness=0)
        y=bot-12
    c.setFillColor(green);c.setFont("SeedSans-Bold",11);c.drawString(26,27,"Open live catalog")
    c.linkURL("https://ding-ding-projects.github.io/material-seeds/",(23,22,124,39),relative=0,thickness=0)
    c.showPage()
    for number,(title,paras) in enumerate(sections,1):
        name=f"section{number}";c.bookmarkPage(name);c.addOutlineEntry(title,name)
        y=page(number+1,title)-14
        for para in paras:
            y=paint(para,body,26,y)-11
        if y<54: raise ValueError("Guide page overflow: "+title)
        c.setFillColor(green);c.setFont("SeedSans-Bold",11);c.drawString(26,27,"Back to contents")
        c.linkRect("","contents",(23,22,126,39),relative=0,thickness=0)
        c.showPage()
    c.save()

if __name__=="__main__":
    main()
