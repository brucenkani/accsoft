"""Applied IFRS & US GAAP: where each topic gets difficult. Content lives in hard_a/b/c.py; build_site.py renders it.
Each point: h (heading), why (the difficulty), how (working it), sme and us (how IFRS for SMEs and US GAAP differ; may be blank).
Drafts for review by a qualified accountant, like the rest of the guides."""
import hard_a, hard_b, hard_c
HARD = {**hard_a.H, **hard_b.H, **hard_c.H}
