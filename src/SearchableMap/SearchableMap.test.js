/* eslint-env jest */

import SearchableMap from './SearchableMap'
import * as fc from 'fast-check'

describe('SearchableMap', () => {
  const strings = ['bin', 'border', 'acqua', 'aqua', 'poisson', 'parachute',
    'parapendio', 'acquamarina', 'summertime', 'summer', 'join', 'mediterraneo',
    'perciò', 'borderline', 'bo']
  const keyValues = strings.map((key, i) => [key, i])
  const object = keyValues.reduce((obj, [key, value]) => ({ ...obj, [key]: value }))

  const editDistance = function (a, b, mem = [[0]]) {
    mem[a.length] = mem[a.length] || [a.length]
    if (mem[a.length][b.length] !== undefined) { return mem[a.length][b.length] }
    const d = (a[a.length - 1] === b[b.length - 1]) ? 0 : 1
    const distance = (a.length === 1 && b.length === 1)
      ? d
      : Math.min(
        ((a.length > 0) ? editDistance(a.slice(0, -1), b, mem) + 1 : Infinity),
        ((b.length > 0) ? editDistance(a, b.slice(0, -1), mem) + 1 : Infinity),
        ((a.length > 0 && b.length > 0) ? editDistance(a.slice(0, -1), b.slice(0, -1), mem) + d : Infinity)
      )
    mem[a.length][b.length] = distance
    return distance
  }

  describe('clear', () => {
    it('empties the map', () => {
      const map = SearchableMap.from(keyValues)
      map.clear()
      expect(Array.from(map.entries())).toEqual([])
    })
  })

  describe('delete', () => {
    it('deletes the entry at the given key', () => {
      const map = SearchableMap.from(keyValues)
      map.delete('border')
      expect(map.has('border')).toBe(false)
      expect(map.has('summer')).toBe(true)
      expect(map.has('borderline')).toBe(true)
      expect(map.has('bo')).toBe(true)
    })

    it('changes the size of the map', () => {
      const map = SearchableMap.from(keyValues)
      const sizeBefore = map.size
      map.delete('summertime')
      expect(map.size).toEqual(sizeBefore - 1)
    })

    it('does nothing if the entry did not exist', () => {
      const map = new SearchableMap()
      expect(() => map.delete('something')).not.toThrow()
    })

    it('leaves the radix tree in the same state as before the entry was added', () => {
      const map = new SearchableMap()

      map.set('hello', 1)
      const before = new SearchableMap(new Map(map._tree))

      map.set('help', 2)
      map.delete('help')

      expect(map).toEqual(before)
    })
  })

  describe('entries', () => {
    it('returns an iterator of entries', () => {
      const map = SearchableMap.from(keyValues)
      const entries = Array.from({ [Symbol.iterator]: () => map.entries() })
      expect(entries.sort()).toEqual(keyValues.sort())
    })

    it('returns an iterable of entries', () => {
      const map = SearchableMap.from(keyValues)
      const entries = Array.from(map.entries())
      expect(entries.sort()).toEqual(keyValues.sort())
    })

    it('returns empty iterator, if the map is empty', () => {
      const map = new SearchableMap()
      const entries = Array.from(map.entries())
      expect(entries).toEqual([])
    })

    it('keeps iterating if an edge is split while iterating', () => {
      const map = SearchableMap.from([['long', 1], ['other', 2]])
      const iterator = map.entries()
      const entries = [iterator.next().value]

      // Splits the "long" edge into "lo" + "ng"
      map.set('lost', 3)

      entries.push(...iterator)
      expect(entries.filter(([key]) => key !== 'lost').sort()).toEqual([['long', 1], ['other', 2]])
    })

    it('keeps iterating if edges are merged while iterating', () => {
      const map = SearchableMap.from([['long', 1], ['lost', 2], ['other', 3]])
      const iterator = map.entries()
      const entries = [iterator.next().value]

      // Merges the "lo" and "ng" edges into "long"
      map.delete('lost')

      entries.push(...iterator)
      expect(entries.sort()).toEqual([['long', 1], ['other', 3]])
    })

    it('skips entries deleted while iterating', () => {
      const map = SearchableMap.from([['long', 1], ['lost', 2], ['other', 3]])
      const iterator = map.entries()
      const entries = [iterator.next().value]

      map.delete('long')
      map.delete('lost')

      entries.push(...iterator)
      expect(entries).toEqual([['other', 3]])
    })
  })

  describe('forEach', () => {
    it('iterates through each entry', () => {
      const entries = []
      const fn = (key, value) => entries.push([key, value])
      const map = SearchableMap.from(keyValues)
      map.forEach(fn)
      expect(entries).toEqual(Array.from(map.entries()))
    })
  })

  describe('get', () => {
    it('gets the value at key', () => {
      const key = 'foo'
      const value = 42
      const map = SearchableMap.fromObject({ [key]: value })
      expect(map.get(key)).toBe(value)
    })

    it('returns undefined if the key is not present', () => {
      const map = new SearchableMap()
      expect(map.get('not-existent')).toBe(undefined)
    })
  })

  describe('has', () => {
    it('returns true if the given key exists in the map', () => {
      const map = new SearchableMap()
      map.set('something', 42)
      expect(map.has('something')).toBe(true)

      map.set('something else', null)
      expect(map.has('something else')).toBe(true)
    })

    it('returns false if the given key does not exist in the map', () => {
      const map = SearchableMap.fromObject({ something: 42 })
      expect(map.has('not-existing')).toBe(false)
      expect(map.has('some')).toBe(false)
    })
  })

  describe('keys', () => {
    it('returns an iterator of keys', () => {
      const map = SearchableMap.from(keyValues)
      const keys = Array.from({ [Symbol.iterator]: () => map.keys() })
      expect(keys.sort()).toEqual(strings.sort())
    })

    it('returns an iterable of keys', () => {
      const map = SearchableMap.from(keyValues)
      const keys = Array.from(map.keys())
      expect(keys.sort()).toEqual(strings.sort())
    })

    it('returns empty iterator, if the map is empty', () => {
      const map = new SearchableMap()
      const keys = Array.from(map.keys())
      expect(keys).toEqual([])
    })
  })

  describe('set', () => {
    it('sets a value at key', () => {
      const map = new SearchableMap()
      const key = 'foo'
      const value = 42
      map.set(key, value)
      expect(map.get(key)).toBe(value)
    })

    it('overrides a value at key if it already exists', () => {
      const map = SearchableMap.fromObject({ foo: 123 })
      const key = 'foo'
      const value = 42
      map.set(key, value)
      expect(map.get(key)).toBe(value)
    })

    it('throws error if the given key is not a string', () => {
      const map = new SearchableMap()
      expect(() => map.set(123, 'foo')).toThrow('key must be a string')
    })
  })

  describe('size', () => {
    it('is a property containing the size of the map', () => {
      const map = SearchableMap.from(keyValues)
      expect(map.size).toEqual(keyValues.length)
      map.set('foo', 42)
      expect(map.size).toEqual(keyValues.length + 1)
      map.delete('border')
      expect(map.size).toEqual(keyValues.length)
      map.clear()
      expect(map.size).toEqual(0)
    })
  })

  describe('update', () => {
    it('sets a value at key applying a function to the previous value', () => {
      const map = new SearchableMap()
      const key = 'foo'
      const fn = jest.fn(x => (x || 0) + 1)
      map.update(key, fn)
      expect(fn).toHaveBeenCalledWith(undefined)
      expect(map.get(key)).toBe(1)
      map.update(key, fn)
      expect(fn).toHaveBeenCalledWith(1)
      expect(map.get(key)).toBe(2)
    })

    it('throws error if the given key is not a string', () => {
      const map = new SearchableMap()
      expect(() => map.update(123, () => {})).toThrow('key must be a string')
    })
  })

  describe('values', () => {
    it('returns an iterator of values', () => {
      const map = SearchableMap.fromObject(object)
      const values = Array.from({ [Symbol.iterator]: () => map.values() })
      expect(values.sort()).toEqual(Object.values(object).sort())
    })

    it('returns an iterable of values', () => {
      const map = SearchableMap.fromObject(object)
      const values = Array.from(map.values())
      expect(values.sort()).toEqual(Object.values(object).sort())
    })

    it('returns empty iterator, if the map is empty', () => {
      const map = new SearchableMap()
      const values = Array.from(map.values())
      expect(values).toEqual([])
    })
  })

  describe('atPrefix', () => {
    it('returns the submap at the given prefix', () => {
      const map = SearchableMap.from(keyValues)

      const sum = map.atPrefix('sum')
      expect(Array.from(sum.keys()).sort()).toEqual(strings.filter(string => string.startsWith('sum')).sort())

      const summer = sum.atPrefix('summer')
      expect(Array.from(summer.keys()).sort()).toEqual(strings.filter(string => string.startsWith('summer')).sort())

      const xyz = map.atPrefix('xyz')
      expect(Array.from(xyz.keys())).toEqual([])

      expect(() => sum.atPrefix('xyz')).toThrow()
    })

    it('correctly computes the size', () => {
      const map = SearchableMap.from(keyValues)
      const sum = map.atPrefix('sum')
      expect(sum.size).toEqual(strings.filter(string => string.startsWith('sum')).length)
    })

    const lookupCases = [
      {
        name: 'radix node',
        entries: [['unicorn', 1], ['universe', 2], ['university', 3], ['unique', 4], ['hello', 5]],
        paths: [['uni']]
      },
      {
        name: 'compressed edge',
        entries: [['unicorn', 1], ['universe', 2], ['university', 3], ['unique', 4]],
        paths: [['univer']]
      },
      {
        name: 'nested absolute prefix',
        entries: [['unicorn', 1], ['universe', 2], ['university', 3], ['unique', 4]],
        paths: [['uni', 'univer']]
      },
      {
        name: 'exact prefix leaf and undefined value',
        entries: [['app', undefined], ['apple', 0], ['application', false], ['appreciate', null], ['apricot', 1]],
        paths: [['app']]
      },
      {
        name: 'Unicode prefixes',
        entries: [['树', 1], ['树叶', undefined], ['树枝', null], ['书', 2], ['🍎', false], ['🍎tree', 0], ['🍎treat', 3], ['🍐tree', 4]],
        paths: [['树'], ['🍎tr'], ['🍎', '🍎tree']]
      },
      {
        name: 'full key and suffix collision',
        entries: [['prefix', 1], ['preprefix', 2], ['pre', 0], ['else', false]],
        paths: [['pre']]
      },
      {
        name: 'empty prefix control',
        entries: [['', undefined], ['foo', 0], ['bar', false]],
        paths: [['']]
      },
      {
        name: 'missing prefix control',
        entries: [['unicorn', 1], ['unique', 4], ['hello', 5]],
        paths: [['missing']]
      }
    ]

    describe.each(lookupCases)('prefix view lookups: $name', ({ entries, paths }) => {
      it.each(['get', 'has'])('%s matches a Map containing the full keys', (method) => {
        const map = SearchableMap.from(entries)
        const rootReference = new Map(entries)
        const keys = [...new Set([
          ...entries.map(([key]) => key),
          '', 'corn', 'verse', 'versity', 'que', 'fix', '叶', 'tree', 'missing'
        ])]

        for (const key of keys) {
          expect(map[method](key)).toEqual(rootReference[method](key))
        }

        for (const path of paths) {
          const view = path.reduce((view, prefix) => view.atPrefix(prefix), map)
          const prefix = path[path.length - 1]
          const reference = new Map(entries.filter(([key]) => key.startsWith(prefix)))

          expect([...view.keys()].sort()).toEqual([...reference.keys()].sort())
          for (const key of keys) {
            expect(view[method](key)).toEqual(reference[method](key))
          }
        }
      })
    })

    it.each(lookupCases)('prefix view shares changes with the original map: $name', ({ entries, paths }) => {
      for (const path of paths) {
        const map = SearchableMap.from(entries)
        const view = path.reduce((view, prefix) => view.atPrefix(prefix), map)
        const prefix = path[path.length - 1]
        const reference = new Map(entries)

        const expectSameEntries = () => {
          const expected = [...reference].filter(([key]) => key.startsWith(prefix))
          expect([...view].sort()).toEqual(expected.sort())
          expect(view.size).toEqual(expected.length)
          expect([...map].sort()).toEqual([...reference].sort())
          expect(map.size).toEqual(reference.size)
        }
        expectSameEntries()

        view.set(prefix + 'x', 6).set(prefix + 'y', 7)
        reference.set(prefix + 'x', 6).set(prefix + 'y', 7)
        expectSameEntries()

        view.update(prefix + 'x', n => n + 1).update(prefix + 'z', () => 8)
        reference.set(prefix + 'x', 7).set(prefix + 'z', 8)
        expectSameEntries()

        expect(view.fetch(prefix + 'z', () => 9)).toEqual(8)
        expect(view.fetch(prefix + 'w', () => 9)).toEqual(9)
        reference.set(prefix + 'w', 9)
        expectSameEntries()

        view.delete(prefix + 'x')
        map.delete(entries[0][0])
        reference.delete(prefix + 'x')
        reference.delete(entries[0][0])
        expectSameEntries()

        view.clear()
        reference.forEach((_, key) => { if (key.startsWith(prefix)) reference.delete(key) })
        expectSameEntries()

        map.set(prefix + 'x', 6)
        reference.set(prefix + 'x', 6)
        expectSameEntries()

        map.clear()
        reference.clear()
        expectSameEntries()
      }
    })

    it('prefix view only takes keys that have its prefix', () => {
      const map = SearchableMap.from([['unicorn', 1], ['hello', 5]])
      const uni = map.atPrefix('uni');

      ['corn', 'hello'].forEach(key => {
        expect(() => uni.set(key, 6)).toThrow('Mismatched prefix')
        expect(() => uni.update(key, () => 6)).toThrow('Mismatched prefix')
        expect(() => uni.fetch(key, () => 6)).toThrow('Mismatched prefix')
        uni.delete(key)
      })
      expect([...map].sort()).toEqual([['hello', 5], ['unicorn', 1]])
    })
  })

  describe('fuzzyGet', () => {
    const terms = ['summer', 'acqua', 'aqua', 'acquire', 'poisson', 'qua']
    const keyValues = terms.map((key, i) => [key, i])
    const map = SearchableMap.from(keyValues)

    it('returns all entries having the given maximum edit distance from the given key', () => {
      [0, 1, 2, 3].forEach(distance => {
        const results = map.fuzzyGet('acqua', distance)
        const entries = Array.from(results)
        expect(entries.map(([key, [value, dist]]) => [key, dist]).sort())
          .toEqual(terms.map(term => [term, editDistance('acqua', term)]).filter(([, d]) => d <= distance).sort())
        expect(entries.every(([key, [value]]) => map.get(key) === value)).toBe(true)
      })
    })

    it('returns an empty object if no matching entries are found', () => {
      expect(map.fuzzyGet('winter', 1)).toEqual(new Map())
    })

    it('compares and returns whole keys in a view', () => {
      const view = map.atPrefix('acq')
      expect(view.fuzzyGet('acqua', 1)).toEqual(new Map([['acqua', [1, 0]]]))
      expect(view.fuzzyGet('aqua', 2)).toEqual(new Map([['acqua', [1, 1]]]))
      expect(view.fuzzyGet('ua', 1)).toEqual(new Map())
      expect(map.atPrefix('qua').fuzzyGet('aqua', 1)).toEqual(new Map([['qua', [5, 1]]]))
    })

    it('returns entries if edit distance is longer than key', () => {
      const map = SearchableMap.from([['x', 1], [' x', 2]])
      expect(Array.from(map.fuzzyGet('x', 2).values())).toEqual([[1, 0], [2, 1]])
    })
  })

  describe('with generated test data', () => {
    it('adds and removes entries', () => {
      const arrayOfStrings = fc.array(fc.oneof(fc.unicodeString(), fc.string()), { maxLength: 70 })
      const string = fc.oneof(fc.unicodeString({ minLength: 0, maxLength: 4 }), fc.string({ minLength: 0, maxLength: 4 }))
      const int = fc.integer({ min: 1, max: 4 })

      fc.assert(fc.property(arrayOfStrings, string, int, (terms, prefix, maxDist) => {
        const map = new SearchableMap()
        const standardMap = new Map()
        const uniqueTerms = [...new Set(terms)]

        terms.forEach((term, i) => {
          map.set(term, i)
          standardMap.set(term, i)
          expect(map.has(term)).toBe(true)
          expect(standardMap.get(term)).toEqual(i)
        })

        expect(map.size).toEqual(standardMap.size)
        expect(Array.from(map.entries()).sort()).toEqual(Array.from(standardMap.entries()).sort())

        expect(Array.from(map.atPrefix(prefix).keys()).sort())
          .toEqual(Array.from(new Set(terms)).filter(t => t.startsWith(prefix)).sort())

        const fuzzy = map.fuzzyGet(terms[0], maxDist)
        expect(Array.from(fuzzy, ([key, [value, dist]]) => [key, dist]).sort())
          .toEqual(uniqueTerms.map(term => [term, editDistance(terms[0], term)])
            .filter(([, dist]) => dist <= maxDist).sort())

        terms.forEach(term => {
          map.delete(term)
          expect(map.has(term)).toBe(false)
          expect(map.get(term)).toEqual(undefined)
        })

        expect(map.size).toEqual(0)
      }))
    })

    it('iterates consistently if entries are set or deleted while iterating', () => {
      const string = fc.stringOf(fc.constantFrom('a', 'b', 'c'), { maxLength: 5 })
      const uniqueStrings = fc.uniqueArray(string, { maxLength: 50 })
      const operations = fc.array(fc.tuple(fc.boolean(), string), { maxLength: 20 })

      fc.assert(fc.property(uniqueStrings, fc.nat(), operations, (keys, steps, changes) => {
        const map = new SearchableMap()
        keys.forEach((key, i) => map.set(key, i))

        const iterator = map.entries()
        const iterated = []
        for (let i = 0; i < steps % (keys.length + 1); i++) {
          iterated.push(iterator.next().value[0])
        }

        const deleted = new Set()
        changes.forEach(([isSet, key]) => {
          if (isSet) {
            map.set(key, -1)
          } else {
            map.delete(key)
            deleted.add(key)
          }
        })

        for (const [key, value] of iterator) {
          expect(map.get(key)).toEqual(value)
          iterated.push(key)
        }

        // No entry is iterated twice, and none of the entries that were never
        // deleted are skipped
        expect(new Set(iterated).size).toEqual(iterated.length)
        expect(iterated).toEqual(expect.arrayContaining(keys.filter((key) => !deleted.has(key))))
      }))
    })
  })
})
