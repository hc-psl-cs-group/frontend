#!/usr/bin/env python3
"""Generate participant survey assets from docs/question_sets, or check for drift."""
import argparse
import json
import re
from pathlib import Path


def read_scenarios(path):
    category = None
    result = {}
    for match in re.finditer(r'(?ms)^(## [^\n]+|### [^\n]+)\n(.*?)(?=^## |^### |\Z)', path.read_text()):
        heading, body = match.groups()
        if heading.startswith('## '):
            category = heading[3:]
            continue
        item_id = heading.split()[1]
        if item_id == 'Q1':
            item_id = 'HP1'
        prompt = re.search(r'^\*\*Question:\*\* (.+)$', body, re.M)
        if not prompt:
            raise ValueError(f'Missing question in {path}: {item_id}')
        if item_id == 'HP1':
            options = [re.sub(r' \(flag\)$', '', answer) for answer in re.findall(r'^- (.+)$', body, re.M)]
            if len(options) != 4:
                raise ValueError(f'Expected four quality-check answers in {path}')
        else:
            pairs = [(int(score), answer) for score, answer in re.findall(r'^- \(([0-3])\) (.+)$', body, re.M)]
            if sorted(score for score, _ in pairs) != [0, 1, 2, 3]:
                raise ValueError(f'Invalid answer key in {path}: {item_id}')
            options = [answer for _, answer in sorted(pairs, reverse=True)] + ['Prefer not to answer']
        if item_id in result:
            raise ValueError(f'Duplicate ID in {path}: {item_id}')
        result[item_id] = {'type': 'radio', 'id': item_id, 'question': prompt[1], 'options': options, 'category': category}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--docs', type=Path, required=True, help='Checkout containing the agreed category hierarchy')
    parser.add_argument('--check', action='store_true', help='Fail on drift without changing any files')
    args = parser.parse_args()
    surveys = Path(__file__).resolve().parents[1] / 'public' / 'surveys'
    source = args.docs / 'question_sets'
    hierarchy_path = source / 'category_hierarchy.json'
    hierarchy = json.loads(hierarchy_path.read_text())

    source_categories = {}
    category = None
    for line in (source / '1_source_statements.md').read_text().splitlines():
        if line.startswith('## '):
            category = line[3:]
        match = re.match(r'^### G(\d+)\b', line)
        if match:
            number = int(match[1])
            if number in source_categories or category is None:
                raise ValueError(f'Invalid source category for G{number}')
            source_categories[number] = category

    categories = {}
    groups = {}
    group_ids = set()
    for group in hierarchy['groups']:
        if group['id'] in group_ids:
            raise ValueError(f'Duplicate parent group: {group["id"]}')
        group_ids.add(group['id'])
        for category in group['categories']:
            if category in groups:
                raise ValueError(f'Duplicate category: {category}')
            groups[category] = group['id']
    for category, numbers in hierarchy['categories'].items():
        for number in numbers:
            if number in categories:
                raise ValueError(f'Duplicate scenario number: {number}')
            categories[number] = category
    if sorted(categories) != list(range(1, 31)) or sorted(source_categories) != list(range(1, 31)):
        raise ValueError('Source and scenario categories must each cover items 1–30 exactly once')
    if len(groups) != 9 or len(group_ids) != 4 or set(groups) != set(hierarchy['categories']) or set(groups) != set(source_categories.values()):
        raise ValueError('Expected four parent groups and the nine original category labels')

    indicators = {}
    indicator_ids = set()
    for indicator in hierarchy['indicators']:
        if indicator['id'] in indicator_ids:
            raise ValueError(f'Duplicate indicator: {indicator["id"]}')
        indicator_ids.add(indicator['id'])
        for number in indicator['items']:
            if number in indicators or categories.get(number) != indicator['category']:
                raise ValueError(f'Invalid indicator mapping: {number}')
            indicators[number] = indicator['id']
    if sorted(indicators) != sorted(hierarchy['categories']['Security culture']):
        raise ValueError('Security culture must have separate, complete indicators')

    outputs = {'category_hierarchy.json': hierarchy_path.read_bytes()}
    for prefix, name, filename in [
        ('GS', 'generic', '2_generic_situations.md'),
        ('M', 'ml_engineer', '3_ml_engineer_situations.md'),
        ('S', 'sales', '4_sales_situations.md'),
    ]:
        questions = read_scenarios(source / filename)
        expected_ids = {f'{prefix}{number}' for number in range(1, 31)} | {'HP1'}
        bank_name = f'{name}_situations.json'
        bank = json.loads((surveys / bank_name).read_text())
        old_ids = [question['id'] for question in bank['questions']]
        if set(questions) != expected_ids or set(old_ids) != expected_ids or len(old_ids) != 31:
            raise ValueError(f'Expected 30 unique scenarios and HP1 in {bank_name} and its source')
        generated = []
        # Preserve the existing order and attention-check position, regardless of Markdown category moves.
        for item_id in old_ids:
            question = questions[item_id]
            entry = {key: question[key] for key in ('type', 'id', 'question', 'options')}
            if item_id != 'HP1':
                number = int(item_id[len(prefix):])
                if question['category'] != categories[number]:
                    raise ValueError(f'Markdown and hierarchy disagree for {item_id}')
                entry.update({
                    'category': categories[number],
                    'sourceCategory': source_categories[number],
                    'group': groups[categories[number]],
                    'indicator': indicators.get(number),
                })
            generated.append(entry)
        # Resolve against the schema in this checkout, including before the branch is merged.
        bank['$schema'] = '../../questions.schema.json'
        bank['questions'] = generated
        outputs[bank_name] = (json.dumps(bank, indent=4, ensure_ascii=False) + '\n').encode()

    different = []
    # Validate all input before writing any assets.
    for filename, content in outputs.items():
        path = surveys / filename
        if not path.exists() or path.read_bytes() != content:
            different.append(filename)
            if not args.check:
                path.write_bytes(content)
    if args.check and different:
        raise SystemExit('Survey assets differ from docs: ' + ', '.join(different))
    print('Verified 90 scenarios, 3 quality checks, 9 categories and 4 parent groups.' if args.check else 'Generated: ' + (', '.join(different) or 'already synchronized'))


if __name__ == '__main__':
    main()
