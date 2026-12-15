import { describe, expect, test } from 'vitest'
import { ledDefaultConfigFields, tryFillLedDefaultsInConfig } from './grid-looks.js'

describe('filling blank LED defaults on the connection page', () => {
	test('a pre-grid.4 connection gets every LED default field', () => {
		const config: Record<string, unknown> = { host: '10.0.0.1' }
		expect(tryFillLedDefaultsInConfig(config)).toBe(true)
		for (const field of ledDefaultConfigFields()) {
			if (field.type === 'static-text') continue
			expect(config[field.id], field.id).not.toBeUndefined()
		}
		expect(config.led_belowColour1).toBe(0xffffff)
		expect(config.host).toBe('10.0.0.1')
	})

	test('values already set are kept, and a full config is left unchanged', () => {
		const config: Record<string, unknown> = { led_belowColour1: 0x123456 }
		tryFillLedDefaultsInConfig(config)
		expect(config.led_belowColour1).toBe(0x123456)
		expect(tryFillLedDefaultsInConfig(config)).toBe(false)
	})
})
