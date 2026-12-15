"""Runs the finder checks: the data is valid, and the search and the picker give the right answers.   python3 store/test/finder_test.py"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import finder
pr = finder.check()
for p in pr: print('  DATA', p)
r = subprocess.run(['node', os.path.join(HERE, 'finder_test.js')], input=json.dumps(finder.data()), text=True)
sys.exit(1 if (pr or r.returncode) else 0)
