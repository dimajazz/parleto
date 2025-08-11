import { onMounted, reactive, toRef } from 'vue';

export function useExampleData<T extends Record<string, any>>() {
  const data = reactive<{ value: null | T[] }>({
    value: null,
  });

  onMounted(() => {
    fetch('http://localhost:5173/example_data.csv')
      .then((r) => r.text())
      .then((r) => (data.value = csvToArray<T>(r)));
  });

  return toRef(() => data.value);
}

export function dataGroup<T extends Record<string, any>, K extends keyof T>(
  input: T[],
  key: K
) {
  return input.reduce((acc, curr) => {
    const item = { ...curr };
    const groupedValue = item[key];

    acc[groupedValue] ??= [];
    acc[groupedValue].push(item);

    return acc;
  }, {} as Record<T[K], T[]>);
}

function csvToArray<T extends Record<string, any>>(input: string) {
  const lines = input.trim().split('\n');
  const headerLine = lines.shift()!;
  const headers = headerLine.split(',');

  return lines.map((line) => {
    const values = line.split(',');

    if (values.length !== headers.length) {
      throw Error('values.length !== headers.length');
    }

    return headers.reduce((acc, header, idx) => {
      const value = values[idx];
      acc[header] = value;
      return acc;
    }, {} as Record<string, string>);
  }) as T[];
}

// TODO: TASK → implement exporting to XML
export function toXml(input: Record<string, any>[]): string {
  if (!input || !input.length) '';

  const escapeXml = (value: any): string =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  let xml = '<items>';

  for (let i = 0; i < input.length; i++) {
    xml += '<item>';
    const obj = input[i];
    for (const key in obj) {
      xml += `<${key}>${escapeXml(obj[key])}</${key}>`;
    }
    xml += '</item>';
  }

  xml += '</items>';
  return xml;
}
