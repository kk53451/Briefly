"""Pin approved variable font weights for consistent Android rendering."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
repo = root.parent
out = root / 'app/src/main/res/font'
out.mkdir(parents=True, exist_ok=True)
sources = [
    (repo / 'docs/revision/briefly-system/assets/fonts/PretendardVariable.ttf', 'Pretendard', [400, 500, 600]),
    (repo / 'docs/revision/briefly-system/assets/fonts/NotoSerifKR-Variable.ttf', 'Editorial', [500]),
]
for source, family, weights in sources:
    for weight in weights:
        font = instantiateVariableFont(TTFont(source), {'wght': weight}, inplace=True)
        # Derived static instances get their own family names; preserve all original
        # copyright/license records and glyphs, including the approved weight.
        derived = 'Briefly UI' if family == 'Pretendard' else 'Briefly Editorial'
        style = {400: 'Regular', 500: 'Medium', 600: 'SemiBold'}[weight]
        names = {1: derived, 2: style, 4: f'{derived} {style}', 6: f'{derived.replace(" ", "")}-{style}', 16: derived, 17: style}
        for record in list(font['name'].names):
            if record.nameID in names:
                font['name'].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
        filename = f'pretendard_{style.lower()}.ttf' if family == 'Pretendard' else 'editorial.ttf'
        font.save(out / filename)
print('Approved Korean font weights exported.')
