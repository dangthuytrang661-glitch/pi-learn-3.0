import sys
from pptx import Presentation

if len(sys.argv) < 2:
    print("Usage: python pptx_reader.py <filename.pptx>")
    sys.exit(1)

pptx_path = sys.argv[1]
txt_path = pptx_path.rsplit('.', 1)[0] + '.txt'

try:
    prs = Presentation(pptx_path)
    text = ""
    for slide in prs.slides:
        for shape in slide.shapes:
            if hasattr(shape, "text"):
                text += shape.text + "\n"
    
    with open(txt_path, 'w', encoding='utf-8') as txt_file:
        txt_file.write(text)
    print(f"Successfully converted {pptx_path} to {txt_path}")
except Exception as e:
    print(f"Error processing {pptx_path}: {e}")
    sys.exit(1)