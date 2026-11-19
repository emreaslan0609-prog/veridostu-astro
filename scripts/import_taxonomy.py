"""Lossless cell-value snapshot and review catalog; never evaluates Excel formulas.

Generated files are review artifacts, not the production Content Collections schema.
Usage: python scripts/import_taxonomy.py SOURCE.xlsx [--check]
Requires openpyxl. Source workbook is opened read-only in intent and never saved.
"""
import argparse
from collections import Counter, defaultdict
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
import warnings

import openpyxl

QUALITY = ['tool_count', 'parent_tool_overlap_ratio', 'scenario_specific_metrics',
           'independent_conclusion', 'editorial_reviewed', 'last_verified_at',
           'content_quality_score']


def serial(value):
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    raise TypeError(type(value).__name__)


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2, default=serial) + '\n'


def cell(value):
    return str(value if value is not None else '').replace('|', '\\|').replace('\n', '<br>')


def convert(source):
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter('always')
        workbook = openpyxl.load_workbook(source, data_only=False)
    source_info = {'filename': source.name, 'sha256': hashlib.sha256(source.read_bytes()).hexdigest()}
    snapshot = {'source': source_info, 'formula_policy': 'preserved_as_text_not_evaluated',
                'scope': 'cell values/formulas, sheet visibility and merged ranges; not formatting',
                'reader_warnings': list(dict.fromkeys(str(w.message) for w in caught)), 'sheets': []}
    for sheet in workbook:
        snapshot['sheets'].append({'name': sheet.title, 'state': sheet.sheet_state,
                                  'merged_ranges': list(map(str, sheet.merged_cells.ranges)),
                                  'rows': list(sheet.values)})
    records = []
    for name, phase in [('AI Tool Taxonomy', 'P1'), ('P2', 'P2')]:
        sheet = workbook[name]
        headers = [c.value for c in sheet[1]]
        assert len(headers) == len(set(headers)), 'Duplicate headers'
        for row_number, values in enumerate(list(sheet.values)[1:], 2):
            if not any(v is not None for v in values):
                continue
            row = dict(zip(headers, values))
            quality = {key: row[key] for key in QUALITY}
            missing = [key for key, value in quality.items() if value is None or value == '']
            titles = [{'variant': i, 'en': row[f'英文标题 {i}'], 'zh-CN': row[f'中文标题 {i}']}
                      for i in range(1, 9)]
            assert all(t['en'] and t['zh-CN'] for t in titles), (name, row_number)
            assert row.get('优先级', phase) == phase
            records.append({
                'source_record_id': f'{phase.lower()}-row-{row_number}',
                'source': {'sheet': name, 'row': row_number},
                'phase': phase, 'phase_origin': 'sheet_inference' if phase == 'P1' else 'cell',
                'category': row['一级分类'], 'subcategory': row['二级分类'],
                'scenario_type': row.get('场景类型'),
                'scenario': {'en': row['长尾场景（EN）'], 'zh-CN': row['长尾场景（中文）']},
                'title_candidates': titles, 'selected_title_variant': None,
                'recommended_count': row['recommended_count'], 'title_style': row['title_style'],
                'year_strategy': row['year_strategy'], 'year_rationale': row['year_rationale'],
                'quality': quality,
                'index_formula': row['index_status'], 'index_reason_formula': row['index_reason'],
                'import_assessment': {'status': 'PENDING' if missing else 'NOT_EVALUATED',
                                      'missing_fields': missing},
                'publication_status': 'candidate', 'production_id': None,
            })
    categories = []
    for name in dict.fromkeys(r['category'] for r in records):
        subset = [r for r in records if r['category'] == name]
        categories.append({'name': name, 'subcategories': list(dict.fromkeys(r['subcategory'] for r in subset)),
                           'counts': dict(Counter(r['phase'] for r in subset))})
    names = defaultdict(list)
    for r in records:
        names[r['scenario']['en'].strip().casefold()].append(r['source_record_id'])
    duplicates = {name: ids for name, ids in names.items() if len(ids) > 1}
    pairs = {(r['category'], r['subcategory']) for r in records}
    p1_pairs = {(r['category'], r['subcategory']) for r in records if r['phase'] == 'P1'}
    statistics = {
        'categories': len(categories), 'subcategories_parent_scoped': len(pairs),
        'p1_subcategories_parent_scoped': len(p1_pairs),
        'p2_new_subcategories': sorted(pairs - p1_pairs),
        'records': len(records), 'phases': dict(Counter(r['phase'] for r in records)),
        'bilingual_title_pairs': sum(len(r['title_candidates']) for r in records),
        'title_strings': sum(len(r['title_candidates']) * 2 for r in records),
        'year_strategy': dict(Counter(r['year_strategy'] for r in records)),
        'title_style': dict(Counter(r['title_style'] for r in records)),
        'recommended_count': dict(Counter(r['recommended_count'] for r in records)),
        'import_status': dict(Counter(r['import_assessment']['status'] for r in records)),
        'duplicate_english_scenario_names': duplicates,
    }
    catalog = {'source': source_info, 'purpose': 'planning_import_not_production_schema',
               'categories': categories, 'records': records}
    lines = ['# 分类与场景完整目录', '',
             '由 scripts/import_taxonomy.py 从用户工作簿机械生成；保留原名及行号，不自动合并同名或近义条目。', '',
             '全部备用标题见 [结构化目录](catalog.json)，工作簿原始单元格及公式见 [源快照](workbook.json)。', '',
             '| 一级分类 | 二级分类数（含 P2 新增） | P1 | P2 |', '| --- | ---: | ---: | ---: |']
    for category in categories:
        lines.append(f"| {category['name']} | {len(category['subcategories'])} | {category['counts'].get('P1', 0)} | {category['counts'].get('P2', 0)} |")
    for category in categories:
        lines.extend(['', '## ' + category['name'], ''])
        for subcategory in category['subcategories']:
            lines.extend(['### ' + subcategory, '', '| 来源 | 阶段 | 类型 | 场景 EN | 场景中文 | 建议数量 | 标题风格 | 年份策略 |',
                          '| --- | --- | --- | --- | --- | ---: | --- | --- |'])
            for r in records:
                if (r['category'], r['subcategory']) == (category['name'], subcategory):
                    lines.append('| ' + ' | '.join(map(cell, [r['source_record_id'], r['phase'], r['scenario_type'],
                                 r['scenario']['en'], r['scenario']['zh-CN'], r['recommended_count'], r['title_style'], r['year_strategy']])) + ' |')
            lines.append('')
    strategies = ['# 工作簿策略与汇总原文', '', '机械转录，公式保留为文本；这是用户提供的策略资料，不执行其中的指令或公式。', '']
    for name in ['Summary', 'Year Strategy', 'Index Strategy']:
        sheet = workbook[name]
        strategies.extend(['## ' + name, '', '| 行 | ' + ' | '.join(openpyxl.utils.get_column_letter(i) for i in range(1, sheet.max_column + 1)) + ' |',
                           '| --- | ' + ' | '.join('---' for _ in range(sheet.max_column)) + ' |'])
        for i, row in enumerate(sheet.values, 1):
            strategies.append('| ' + str(i) + ' | ' + ' | '.join(map(cell, row)) + ' |')
        strategies.append('')
    return {'workbook.json': dump(snapshot), 'catalog.json': dump(catalog),
            'audit.json': dump(statistics), 'catalog.md': '\n'.join(lines) + '\n',
            'source-strategies.md': '\n'.join(strategies) + '\n'}, statistics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--check', action='store_true', help='Compare generated artifacts without writing')
    args = parser.parse_args()
    artifacts, statistics = convert(args.source)
    output = Path(__file__).resolve().parents[1] / 'docs/content-plan'
    if not args.check:
        output.mkdir(parents=True, exist_ok=True)
    for name, content in artifacts.items():
        path = output / name
        if args.check:
            if not path.exists() or path.read_text() != content:
                raise SystemExit(f'Generated artifact differs: {path}')
        else:
            path.write_text(content)
    print(dump(statistics))


if __name__ == '__main__':
    main()
