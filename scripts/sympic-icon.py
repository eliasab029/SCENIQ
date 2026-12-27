# Generates the SYMPIC app icon (SVG). Render the PNG sizes with Chromium, see PROJECT_STATUS.md (Branding).
def mark(fg='#2A2521', rose='#C9988B', w=70):
    L, R, T, B = 326, 698, 252, 772
    h = w / 2
    lx, ty, by = L + h, T + h, B - h
    rx = R - h
    my = (T + B) / 2
    bw, gap = 38, 22
    bars_x = [L + i * (bw + gap) for i in range(3)]
    bar_end = L + 3 * (bw + gap)
    d = f'M{R},{ty} H{lx} V{my} H{rx} V{by} H{bar_end}'
    out = [f'<path d="{d}" fill="none" stroke="{fg}" stroke-width="{w}" stroke-linejoin="miter" stroke-linecap="butt"/>']
    # sound: three bars, tallest on the left – together they draw the lower curl of the S
    for x, k in zip(bars_x, [2.15, 1.6, 1.0]):
        hh = w * k
        out.append(f'<rect x="{x:.0f}" y="{B - hh:.0f}" width="{bw}" height="{hh:.0f}" fill="{fg}"/>')
    # picture: rosé square = the upper curl of the S
    out.append(f'<rect x="{R - w}" y="{T + w + 22}" width="{w}" height="{w}" fill="{rose}"/>')
    return '\n  '.join(out)

def svg(bg=('#F2EADF', '#E7DAC8'), size=1024, transparent=False, **kw):
    bgs = '' if transparent else f'<rect width="1024" height="1024" fill="url(#g)"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg[0]}"/><stop offset="1" stop-color="{bg[1]}"/></linearGradient></defs>
  {bgs}
  {mark(**kw)}
</svg>'''
if __name__ == '__main__':
    open('icon.svg', 'w').write(svg())
